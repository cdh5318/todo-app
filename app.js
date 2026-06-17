class TodoApp {
    constructor() {
        this.supabase = window.supabase.createClient(
            SUPABASE_CONFIG.url,
            SUPABASE_CONFIG.anonKey
        );
        this.currentUserId = null;
        this.todos = [];
        this.userName = '';
        this.draggedElement = null;
        this.draggedTodo = null;
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.initializeApp().catch(error => this.handleError(error));
    }

    async initializeApp() {
        try {
            this.showLoading();
            await this.loadOrCreateUser();
            await this.migrateFromLocalStorage();
            await this.loadTodos();
            this.displayUserInfo();
            this.renderAllTodos();
        } catch (error) {
            this.handleError(error);
        } finally {
            this.hideLoading();
        }
    }

    setupEventListeners() {
        document.getElementById('saveUserBtn').addEventListener('click', () => this.saveUserName());
        document.getElementById('editUserBtn').addEventListener('click', () => this.editUserName());
        document.getElementById('userName').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.saveUserName();
        });

        document.getElementById('addTodoBtn').addEventListener('click', () => this.addTodo());
        document.getElementById('todoInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.addTodo();
        });

        this.setupDragAndDrop();
    }

    setupDragAndDrop() {
        const todoLists = document.querySelectorAll('.todo-list');

        todoLists.forEach(list => {
            list.addEventListener('dragover', (e) => {
                e.preventDefault();
                list.classList.add('drag-over');
            });

            list.addEventListener('dragleave', (e) => {
                if (e.target === list) {
                    list.classList.remove('drag-over');
                }
            });

            list.addEventListener('drop', async (e) => {
                e.preventDefault();
                list.classList.remove('drag-over');

                const targetPriority = list.dataset.priority;

                if (this.draggedTodo) {
                    try {
                        this.draggedTodo.priority = targetPriority;

                        const allTodosInTarget = this.todos.filter(t => t.priority === targetPriority);

                        const afterElement = this.getDragAfterElement(list, e.clientY);

                        if (afterElement) {
                            const afterId = parseInt(afterElement.dataset.id);
                            const afterTodo = this.todos.find(t => t.id === afterId);
                            const afterIndex = allTodosInTarget.indexOf(afterTodo);

                            allTodosInTarget.splice(allTodosInTarget.indexOf(this.draggedTodo), 1);
                            allTodosInTarget.splice(afterIndex, 0, this.draggedTodo);
                        } else {
                            allTodosInTarget.splice(allTodosInTarget.indexOf(this.draggedTodo), 1);
                            allTodosInTarget.push(this.draggedTodo);
                        }

                        allTodosInTarget.forEach((todo, index) => {
                            todo.order = index;
                        });

                        this.renderAllTodos();

                        await Promise.all(allTodosInTarget.map(todo =>
                            this.supabase
                                .from('todos')
                                .update({ priority: todo.priority, order: todo.order })
                                .eq('id', todo.id)
                        ));
                    } catch (error) {
                        this.showError('드래그 앤 드롭 저장 실패');
                        await this.loadTodos();
                        this.renderAllTodos();
                    }
                }
            });
        });
    }

    getDragAfterElement(container, y) {
        const draggableElements = [...container.querySelectorAll('.todo-item:not(.dragging)')];

        return draggableElements.reduce((closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = y - box.top - box.height / 2;

            if (offset < 0 && offset > closest.offset) {
                return { offset: offset, element: child };
            } else {
                return closest;
            }
        }, { offset: Number.NEGATIVE_INFINITY }).element;
    }

    async loadOrCreateUser() {
        const cachedUserId = localStorage.getItem('userId');

        if (cachedUserId) {
            const { data, error } = await this.supabase
                .from('users')
                .select('*')
                .eq('id', cachedUserId)
                .single();

            if (!error && data) {
                this.currentUserId = data.id;
                this.userName = data.name;
                return;
            }
        }

        const legacyUserName = localStorage.getItem('userName');

        if (legacyUserName) {
            const { data, error } = await this.supabase
                .from('users')
                .insert({ name: legacyUserName })
                .select()
                .single();

            if (!error && data) {
                this.currentUserId = data.id;
                this.userName = data.name;
                localStorage.setItem('userId', data.id);
                localStorage.removeItem('userName');
                return;
            }
        }

        this.currentUserId = null;
        this.userName = '';
    }

    async saveUserName() {
        const nameInput = document.getElementById('userName');
        const name = nameInput.value.trim();

        if (!name) return;

        try {
            const saveBtn = document.getElementById('saveUserBtn');
            saveBtn.disabled = true;

            if (this.currentUserId) {
                const { error } = await this.supabase
                    .from('users')
                    .update({ name })
                    .eq('id', this.currentUserId);

                if (error) throw error;

                this.userName = name;
            } else {
                const { data, error } = await this.supabase
                    .from('users')
                    .insert({ name })
                    .select()
                    .single();

                if (error) throw error;

                this.currentUserId = data.id;
                this.userName = data.name;
                localStorage.setItem('userId', data.id);
            }

            this.displayUserInfo();
        } catch (error) {
            this.showError('사용자 이름 저장 실패');
            console.error(error);
        } finally {
            document.getElementById('saveUserBtn').disabled = false;
        }
    }

    editUserName() {
        document.querySelector('.user-input').style.display = 'flex';
        document.querySelector('.user-display').style.display = 'none';
        document.getElementById('userName').value = this.userName;
        document.getElementById('userName').focus();
    }

    displayUserInfo() {
        if (this.userName) {
            document.getElementById('userNameDisplay').textContent = `${this.userName}님의 할일`;
            document.querySelector('.user-input').style.display = 'none';
            document.querySelector('.user-display').style.display = 'flex';
        } else {
            document.querySelector('.user-input').style.display = 'flex';
            document.querySelector('.user-display').style.display = 'none';
        }
    }

    async loadTodos() {
        if (!this.currentUserId) {
            this.todos = [];
            return;
        }

        try {
            const { data, error } = await this.supabase
                .from('todos')
                .select('*')
                .eq('user_id', this.currentUserId)
                .order('priority')
                .order('order');

            if (error) throw error;

            this.todos = data || [];
        } catch (error) {
            this.showError('할일 목록 불러오기 실패');
            console.error(error);
            this.todos = [];
        }
    }

    async addTodo() {
        const input = document.getElementById('todoInput');
        const prioritySelect = document.getElementById('prioritySelect');
        const text = input.value.trim();
        const priority = prioritySelect.value;

        if (!text) return;

        if (!this.currentUserId) {
            this.showError('먼저 이름을 입력해주세요');
            return;
        }

        try {
            const addBtn = document.getElementById('addTodoBtn');
            addBtn.disabled = true;

            const todosWithSamePriority = this.todos.filter(t => t.priority === priority);
            const maxOrder = todosWithSamePriority.length > 0
                ? Math.max(...todosWithSamePriority.map(t => t.order || 0))
                : -1;

            const { data, error } = await this.supabase
                .from('todos')
                .insert({
                    user_id: this.currentUserId,
                    text: text,
                    priority: priority,
                    completed: false,
                    order: maxOrder + 1
                })
                .select()
                .single();

            if (error) throw error;

            this.todos.push(data);
            this.renderAllTodos();
            input.value = '';
            prioritySelect.value = 'medium';
        } catch (error) {
            this.showError('할일 추가 실패');
            console.error(error);
        } finally {
            document.getElementById('addTodoBtn').disabled = false;
        }
    }

    async toggleTodo(id) {
        const todo = this.todos.find(t => t.id === id);
        if (!todo) return;

        const previousState = todo.completed;
        todo.completed = !todo.completed;
        this.renderAllTodos();

        try {
            const { error } = await this.supabase
                .from('todos')
                .update({ completed: todo.completed })
                .eq('id', id);

            if (error) throw error;
        } catch (error) {
            todo.completed = previousState;
            this.renderAllTodos();
            this.showError('할일 상태 변경 실패');
            console.error(error);
        }
    }

    async deleteTodo(id) {
        if (!confirm('이 할일을 삭제하시겠습니까?')) return;

        try {
            const { error } = await this.supabase
                .from('todos')
                .delete()
                .eq('id', id);

            if (error) throw error;

            this.todos = this.todos.filter(t => t.id !== id);
            this.renderAllTodos();
        } catch (error) {
            this.showError('할일 삭제 실패');
            console.error(error);
        }
    }

    async migrateFromLocalStorage() {
        if (!this.currentUserId) return;

        const storedTodos = localStorage.getItem('todos');
        if (!storedTodos) return;

        try {
            const oldTodos = JSON.parse(storedTodos);
            if (!Array.isArray(oldTodos) || oldTodos.length === 0) {
                localStorage.removeItem('todos');
                return;
            }

            const { data: existingTodos } = await this.supabase
                .from('todos')
                .select('id')
                .eq('user_id', this.currentUserId);

            if (existingTodos && existingTodos.length > 0) {
                localStorage.removeItem('todos');
                return;
            }

            const todosToInsert = oldTodos.map(todo => ({
                user_id: this.currentUserId,
                text: todo.text,
                priority: todo.priority || 'medium',
                completed: todo.completed || false,
                order: todo.order !== undefined ? todo.order : 0
            }));

            const { error } = await this.supabase
                .from('todos')
                .insert(todosToInsert);

            if (error) throw error;

            localStorage.removeItem('todos');
            console.log('localStorage 데이터 마이그레이션 완료');
        } catch (error) {
            console.error('마이그레이션 오류:', error);
        }
    }

    renderAllTodos() {
        const priorities = ['high', 'medium', 'low'];

        priorities.forEach(priority => {
            this.renderTodosByPriority(priority);
        });
    }

    renderTodosByPriority(priority) {
        const todoList = document.getElementById(`todoList-${priority}`);
        const countElement = document.getElementById(`count-${priority}`);

        const todosForPriority = this.todos
            .filter(t => t.priority === priority)
            .sort((a, b) => (a.order || 0) - (b.order || 0));

        countElement.textContent = todosForPriority.length;

        if (todosForPriority.length === 0) {
            todoList.innerHTML = `
                <div class="empty-state">
                    <span class="material-icons">inbox</span>
                    <p>할일이 없습니다</p>
                </div>
            `;
            return;
        }

        todoList.innerHTML = todosForPriority.map(todo => `
            <li class="todo-item ${todo.completed ? 'completed' : ''}"
                draggable="true"
                data-id="${todo.id}"
                ondragstart="app.handleDragStart(event, ${todo.id})"
                ondragend="app.handleDragEnd(event)">
                <span class="material-icons drag-handle">drag_indicator</span>
                <input
                    type="checkbox"
                    ${todo.completed ? 'checked' : ''}
                    onchange="app.toggleTodo(${todo.id})"
                >
                <span class="todo-text">${this.escapeHtml(todo.text)}</span>
                <button class="btn-delete" onclick="app.deleteTodo(${todo.id})">
                    <span class="material-icons">delete</span>
                </button>
            </li>
        `).join('');
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    handleDragStart(event, todoId) {
        this.draggedElement = event.target;
        this.draggedTodo = this.todos.find(t => t.id === todoId);
        event.target.classList.add('dragging');
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/html', event.target.innerHTML);
    }

    handleDragEnd(event) {
        event.target.classList.remove('dragging');
        document.querySelectorAll('.todo-list').forEach(list => {
            list.classList.remove('drag-over');
        });
        this.draggedElement = null;
        this.draggedTodo = null;
    }

    showLoading() {
        document.getElementById('loadingOverlay').style.display = 'flex';
    }

    hideLoading() {
        document.getElementById('loadingOverlay').style.display = 'none';
    }

    showError(message) {
        this.showToast(message, 'error');
    }

    showSuccess(message) {
        this.showToast(message, 'success');
    }

    showToast(message, type = 'error') {
        const container = document.getElementById('toastContainer');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        const icon = type === 'error' ? 'error' : 'check_circle';

        toast.innerHTML = `
            <span class="material-icons">${icon}</span>
            <div class="toast-message">${message}</div>
        `;

        container.appendChild(toast);

        setTimeout(() => {
            toast.style.animation = 'slideIn 0.3s ease reverse';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    handleError(error) {
        console.error('Application error:', error);
        this.showError('오류가 발생했습니다. 페이지를 새로고침해주세요.');
    }
}

const app = new TodoApp();
