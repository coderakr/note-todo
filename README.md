# Notebook Todo

A notebook-inspired todo app built with React, TypeScript, and Vite.

It lets users create, edit, delete, and complete todos with a paper-like interface, while storing everything in `localStorage` so data stays available after refresh with no auth or backend required.

## Preview

![Notebook Todo preview](./Assets/todo.png)

## Highlights

- Notebook-style UI with ruled paper todo cards
- Add, update, delete, and mark todos as complete
- Separate sections for active and completed pages
- Local storage persistence in the browser
- Mobile-friendly responsive layout
- Read-more support for long notes

## Tech Stack

- React 19
- TypeScript
- Vite
- CSS
- Browser `localStorage`

## Run The Project

### Install dependencies

```bash
npm install
```

### Start the development server

```bash
npm run dev
```

### Build for production

```bash
npm run build
```

### Preview the production build

```bash
npm run preview
```

## Project Idea

The app is designed to feel like writing tasks into a physical notebook instead of using a generic dashboard. Each todo appears like a notebook page, with lined paper styling, a handwritten-workspace feel, and controls that stay simple and focused.

## Main Features

### Todo actions

- Create a new todo with a title and optional notes
- Edit existing todos inline
- Delete todos instantly
- Toggle completion from the notebook page header

### Persistence

- Todos are saved in browser `localStorage`
- Data remains available after page reload
- No account, login, or backend setup needed

### Notes experience

- Notes render line-by-line to match the notebook layout
- Long notes can be expanded with `Read more`
- Completed todos can be restored back to the active list

## Scripts

```bash
npm run dev      # start local development
npm run build    # create production build
npm run preview  # preview production build
npm run lint     # run ESLint
```
