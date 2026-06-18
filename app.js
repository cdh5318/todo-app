class TodoApp {
    constructor() {
        this.supabase = window.supabase.createClient(
            SUPABASE_CONFIG.url,
            SUPABASE_CONFIG.anonKey
        );
        this.authUser = null;
        this.currentUserId = null;
        this.userName = '';
        this.todos = [];
        this.draggedElement = null;
        this.draggedTodo = null;
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.setupAuthListener();
        this.initializeApp().catch(error => this.handleError(error));
    }

    setupAuthListener() {
        this.supabase.auth.onAuthStateChange((event, session) => {
            if (event === 'SIGNED_IN') {
                this.handleSignIn(session);
            } else if (event === 'SIGNED_OUT') {
                this.handleSignOut();
            }
        });
    }

    async handleSignIn(session) {
        this.authUser = session.user;
        this.currentUserId = session.user.id;
        await this.loadOrCreateUserProfile();
        await this.loadTodos();
        this.displayUserInfo();
        this.renderAllTodos();
    }

    handleSignOut() {
        this.authUser = null;
        this.currentUserId = null;
        this.userName = '';
        this.todos = [];
        this.displayUserInfo();
        this.renderAllTodos();
    }

    async initializeApp() {
        try {
            this.showLoading();

            // Check if we're coming back from an OAuth redirect
            const hashParams = new URLSearchParams(window.location.hash.substring(1));
            if (hashParams.get('access_token')) {
                // Wait for Supabase to process the callback
                await new Promise(resolve => setTimeout(resolve, 500));
            }

            await this.checkAuthSession();
            if (this.currentUserId) {
                await this.loadTodos();
            }
            this.displayUserInfo();
            this.renderAllTodos();
        } catch (error) {
            this.handleError(error);
        } finally {
            this.hideLoading();
        }
    }

    async checkAuthSession() {
        const { data: { session } } = await this.supabase.auth.getSession();

        if (session) {
            this.authUser = session.user;
            this.currentUserId = session.user.id;
            await this.loadOrCreateUserProfile();
        } else {
            this.authUser = null;
            this.currentUserId = null;
            this.userName = '';
        }
    }

    async loadOrCreateUserProfile() {
        if (!this.currentUserId) return;

        try {
            const { data, error } = await this.supabase
                .from('users')
                .select('*')
                .eq('id', this.currentUserId)
                .single();

            if (error && error.code === 'PGRST116') {
                // 프로필이 없으면 생성
                let defaultName;

                // OAuth 제공자의 user_metadata에서 이름 추출
                if (this.authUser.user_metadata) {
                    // Google: full_name 또는 name
                    // GitHub: full_name 또는 user_name
                    defaultName = this.authUser.user_metadata.full_name
                        || this.authUser.user_metadata.name
                        || this.authUser.user_metadata.user_name;
                }

                // 이름이 없으면 이메일 앞부분 사용
                if (!defaultName && this.authUser.email) {
                    defaultName = this.authUser.email.split('@')[0];
                }

                // 최종 폴백
                if (!defaultName) {
                    defaultName = 'User';
                }

                const { data: newUser, error: insertError } = await this.supabase
                    .from('users')
                    .insert({
                        id: this.currentUserId,
                        name: defaultName,
                        email: this.authUser.email || ''
                    })
                    .select()
                    .single();

                if (insertError) {
                    console.error('프로필 생성 오류:', insertError);
                    this.userName = defaultName;
                } else {
                    this.userName = newUser.name;
                }
            } else if (error) {
                throw error;
            } else {
                this.userName = data.name;
            }
        } catch (error) {
            console.error('프로필 로드 오류:', error);
            this.userName = this.authUser.email || 'User';
        }
    }

    setupEventListeners() {
        document.getElementById('loginBtn').addEventListener('click', () => this.login());
        document.getElementById('signupBtn').addEventListener('click', () => this.signup());
        document.getElementById('logoutBtn').addEventListener('click', () => this.logout());

        document.getElementById('showSignupLink').addEventListener('click', (e) => {
            e.preventDefault();
            this.showSignupForm();
        });

        document.getElementById('showLoginLink').addEventListener('click', (e) => {
            e.preventDefault();
            this.showLoginForm();
        });

        document.getElementById('loginPassword').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.login();
        });

        document.getElementById('signupPassword').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.signup();
        });

        // OAuth login buttons
        document.getElementById('googleLoginBtn').addEventListener('click', () => this.signInWithOAuth('google'));
        document.getElementById('githubLoginBtn').addEventListener('click', () => this.signInWithOAuth('github'));

        // OAuth signup buttons (same handlers - OAuth doesn't distinguish login/signup)
        document.getElementById('googleSignupBtn').addEventListener('click', () => this.signInWithOAuth('google'));
        document.getElementById('githubSignupBtn').addEventListener('click', () => this.signInWithOAuth('github'));

        document.getElementById('addTodoBtn').addEventListener('click', () => this.addTodo());
        document.getElementById('todoInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.addTodo();
        });

        this.setupDragAndDrop();
    }

    showLoginForm() {
        document.getElementById('loginForm').style.display = 'flex';
        document.getElementById('signupForm').style.display = 'none';
        document.getElementById('loginError').textContent = '';
        document.getElementById('signupError').textContent = '';
    }

    showSignupForm() {
        document.getElementById('loginForm').style.display = 'none';
        document.getElementById('signupForm').style.display = 'flex';
        document.getElementById('loginError').textContent = '';
        document.getElementById('signupError').textContent = '';
    }

    async signup() {
        const name = document.getElementById('signupName').value.trim();
        const email = document.getElementById('signupEmail').value.trim();
        const password = document.getElementById('signupPassword').value;
        const errorElement = document.getElementById('signupError');

        errorElement.textContent = '';

        if (!name) {
            errorElement.textContent = '이름을 입력해주세요.';
            return;
        }

        if (!email) {
            errorElement.textContent = '이메일을 입력해주세요.';
            return;
        }

        if (!password || password.length < 6) {
            errorElement.textContent = '비밀번호는 최소 6자 이상이어야 합니다.';
            return;
        }

        try {
            const signupBtn = document.getElementById('signupBtn');
            signupBtn.disabled = true;

            const { data, error } = await this.supabase.auth.signUp({
                email: email,
                password: password
            });

            if (error) throw error;

            if (data.user) {
                // 이메일 확인이 필요한 경우
                if (data.user.identities && data.user.identities.length === 0) {
                    this.showSuccess('회원가입 성공! 이메일을 확인해주세요.');
                    this.showLoginForm();
                } else {
                    // 이메일 확인이 비활성화된 경우 바로 프로필 생성
                    await this.supabase
                        .from('users')
                        .insert({
                            id: data.user.id,
                            name: name,
                            email: email
                        });

                    this.showSuccess('회원가입 성공! 이메일 인증 링크를 확인해주세요.');
                }

                document.getElementById('signupName').value = '';
                document.getElementById('signupEmail').value = '';
                document.getElementById('signupPassword').value = '';
            }
        } catch (error) {
            console.error('회원가입 오류:', error);

            if (error.message.includes('already registered')) {
                errorElement.textContent = '이미 등록된 이메일입니다.';
            } else {
                errorElement.textContent = '회원가입 실패: ' + error.message;
            }
        } finally {
            document.getElementById('signupBtn').disabled = false;
        }
    }

    async login() {
        const email = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value;
        const errorElement = document.getElementById('loginError');

        errorElement.textContent = '';

        if (!email) {
            errorElement.textContent = '이메일을 입력해주세요.';
            return;
        }

        if (!password) {
            errorElement.textContent = '비밀번호를 입력해주세요.';
            return;
        }

        try {
            const loginBtn = document.getElementById('loginBtn');
            loginBtn.disabled = true;

            const { data, error } = await this.supabase.auth.signInWithPassword({
                email: email,
                password: password
            });

            if (error) throw error;

            this.showSuccess('로그인 성공!');

            document.getElementById('loginEmail').value = '';
            document.getElementById('loginPassword').value = '';
        } catch (error) {
            console.error('로그인 오류:', error);

            if (error.message.includes('Invalid login credentials')) {
                errorElement.textContent = '이메일 또는 비밀번호가 올바르지 않습니다.';
            } else {
                errorElement.textContent = '로그인 실패: ' + error.message;
            }
        } finally {
            document.getElementById('loginBtn').disabled = false;
        }
    }

    async logout() {
        try {
            const { error } = await this.supabase.auth.signOut();
            if (error) throw error;

            this.showSuccess('로그아웃되었습니다.');
        } catch (error) {
            console.error('로그아웃 오류:', error);
            this.showError('로그아웃 실패');
        }
    }

    async signInWithOAuth(provider) {
        try {
            // Clear existing errors
            document.getElementById('loginError').textContent = '';
            document.getElementById('signupError').textContent = '';

            // Disable all OAuth buttons to prevent double-clicks
            const oauthButtons = document.querySelectorAll('.btn-oauth');
            oauthButtons.forEach(btn => btn.disabled = true);

            console.log('Starting OAuth with provider:', provider);
            console.log('Redirect URL:', window.location.origin + window.location.pathname);

            const { data, error } = await this.supabase.auth.signInWithOAuth({
                provider: provider,
                options: {
                    redirectTo: window.location.origin + window.location.pathname
                }
            });

            if (error) {
                console.error('OAuth error details:', error);
                throw error;
            }

            console.log('OAuth initiated successfully:', data);
            // User will be redirected to OAuth provider's page
            // Actual sign-in handling happens in onAuthStateChange listener

        } catch (error) {
            console.error(`${provider} OAuth 오류:`, error);
            console.error('Error stack:', error.stack);

            // Re-enable buttons on error
            const oauthButtons = document.querySelectorAll('.btn-oauth');
            oauthButtons.forEach(btn => btn.disabled = false);

            // Show error in both forms
            const loginError = document.getElementById('loginError');
            const signupError = document.getElementById('signupError');
            const errorMessage = `${provider} 로그인 실패: ${error.message}`;

            if (loginError.offsetParent !== null) {
                loginError.textContent = errorMessage;
            }
            if (signupError.offsetParent !== null) {
                signupError.textContent = errorMessage;
            }

            this.showError(errorMessage);
        }
    }

    displayUserInfo() {
        const loginForm = document.getElementById('loginForm');
        const signupForm = document.getElementById('signupForm');
        const userDisplay = document.getElementById('userDisplay');

        if (this.authUser) {
            loginForm.style.display = 'none';
            signupForm.style.display = 'none';
            userDisplay.style.display = 'flex';
            document.getElementById('userNameDisplay').textContent = `${this.userName}님의 할일`;
        } else {
            loginForm.style.display = 'flex';
            signupForm.style.display = 'none';
            userDisplay.style.display = 'none';
        }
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
            this.showError('로그인이 필요합니다');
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
