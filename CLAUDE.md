# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a client-side TODO list application built with vanilla HTML, CSS, and JavaScript. No build tools, frameworks, or backend required - just open `index.html` in a browser.

## Architecture

**Single-Class Design**: The entire application logic is contained in the `TodoApp` class in `app.js`:
- Constructor initializes state from localStorage
- All state mutations go through class methods
- DOM manipulation happens in render methods
- Event handlers are bound in `setupEventListeners()`

**Data Model**:
```javascript
{
  id: timestamp,
  text: string,
  priority: 'high' | 'medium' | 'low',
  completed: boolean,
  order: number,  // for drag-and-drop ordering within priority
  createdAt: ISO string
}
```

**Priority System**: Todos are organized into three separate lists (high/medium/low priority). Each priority group maintains its own ordering via the `order` field.

**Drag & Drop**: Uses HTML5 Drag and Drop API. When a todo is dragged to a different priority section, its `priority` field updates automatically. Within the same section, the `order` field adjusts.

**Persistence**: All data stored in localStorage:
- `todos`: Array of todo objects
- `userName`: User's name string

## Key Design Decisions

1. **Array-based storage**: Todos are stored as a flat array. Prior versions used date-keyed objects - `loadTodos()` includes compatibility logic to detect and reset old formats.

2. **Three separate lists**: HTML has three `<ul>` elements with `data-priority` attributes. Rendering filters todos by priority and sorts by `order`.

3. **Material Design**: Uses Google Material Icons and follows Material Design elevation/color system via CSS custom properties.

4. **Responsive breakpoints**: 768px (tablet) and 480px (mobile) - grid collapses to single column on smaller screens.

## Git Workflow

**IMPORTANT**: Always use `git merge`, never `git rebase`. When working with git commands, you only need to consider files in this directory (`/home/dong/work/kosa-vibecoding-2026-3rd/src/exercise/cdh5318/day02/todo`). Do not read or reference files from parent or sibling directories.

## Development

**No build step required**. To test changes:
1. Edit HTML/CSS/JS files
2. Open (or refresh) `index.html` in browser
3. Use browser DevTools Console to debug

**Testing drag-and-drop**: Must test in browser - drag behavior cannot be unit tested easily. Verify:
- Dragging within same priority reorders
- Dragging to different priority changes `priority` field
- Order persists after page reload

**Debugging localStorage**: 
- Open DevTools → Application → Local Storage
- Key `todos` contains the array
- To reset: `localStorage.clear()` in console

## Common Issues

**"todos.push is not a function"**: localStorage contains old object-based format. The app auto-detects and resets to empty array, but existing data is lost. Warn users to export data first if upgrading.

**Drag not working on mobile**: HTML5 drag-and-drop doesn't work on touch devices. Would need touch event handlers as fallback.

**Completed todos mixed with active**: No filter UI currently. Completed items stay in their priority section with strikethrough styling.
