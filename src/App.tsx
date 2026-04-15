import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import './App.css'

type Todo = {
  id: string
  title: string
  notes: string
  completed: boolean
  createdAt: string
  updatedAt: string
  completedAt: string | null
}

type TodoDraft = {
  title: string
  notes: string
}

const STORAGE_KEY = 'notebook-todos'

const emptyDraft = (): TodoDraft => ({
  title: '',
  notes: '',
})

const isTodoRecord = (value: unknown): value is Todo => {
  if (!value || typeof value !== 'object') {
    return false
  }

  const todo = value as Record<string, unknown>

  return (
    typeof todo.id === 'string' &&
    typeof todo.title === 'string' &&
    typeof todo.notes === 'string' &&
    typeof todo.completed === 'boolean' &&
    typeof todo.createdAt === 'string' &&
    typeof todo.updatedAt === 'string' &&
    (typeof todo.completedAt === 'string' || todo.completedAt === null)
  )
}

const loadTodos = (): Todo[] => {
  if (typeof window === 'undefined') {
    return []
  }

  const storedValue = window.localStorage.getItem(STORAGE_KEY)

  if (!storedValue) {
    return []
  }

  try {
    const parsedValue = JSON.parse(storedValue)

    if (!Array.isArray(parsedValue)) {
      return []
    }

    return parsedValue.filter(isTodoRecord)
  } catch {
    return []
  }
}

const createTodoId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `todo-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

const buildCanvasFont = (styles: CSSStyleDeclaration) =>
  [
    styles.fontStyle,
    styles.fontVariant,
    styles.fontWeight,
    styles.fontSize,
    styles.fontFamily,
  ]
    .filter(Boolean)
    .join(' ')

const splitWordByWidth = (
  word: string,
  maxWidth: number,
  context: CanvasRenderingContext2D,
) => {
  const segments: string[] = []
  let currentSegment = ''

  for (const character of word) {
    const nextSegment = `${currentSegment}${character}`

    if (currentSegment && context.measureText(nextSegment).width > maxWidth) {
      segments.push(currentSegment)
      currentSegment = character
      continue
    }

    currentSegment = nextSegment
  }

  if (currentSegment) {
    segments.push(currentSegment)
  }

  return segments
}

const splitParagraphByWidth = (
  paragraph: string,
  maxWidth: number,
  context: CanvasRenderingContext2D,
) => {
  const words = paragraph.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let currentLine = ''

  words.forEach((word) => {
    if (context.measureText(word).width > maxWidth) {
      const segments = splitWordByWidth(word, maxWidth, context)

      segments.forEach((segment) => {
        const nextLine = currentLine ? `${currentLine} ${segment}` : segment

        if (currentLine && context.measureText(nextLine).width > maxWidth) {
          lines.push(currentLine)
          currentLine = segment
          return
        }

        currentLine = nextLine
      })

      return
    }

    const nextLine = currentLine ? `${currentLine} ${word}` : word

    if (currentLine && context.measureText(nextLine).width > maxWidth) {
      lines.push(currentLine)
      currentLine = word
      return
    }

    currentLine = nextLine
  })

  if (currentLine) {
    lines.push(currentLine)
  }

  return lines
}

const sortActiveTodos = (todos: Todo[]) =>
  [...todos].sort(
    (firstTodo, secondTodo) =>
      new Date(secondTodo.createdAt).getTime() -
      new Date(firstTodo.createdAt).getTime(),
  )

const sortCompletedTodos = (todos: Todo[]) =>
  [...todos].sort((firstTodo, secondTodo) => {
    const secondCompletedAt = secondTodo.completedAt ?? secondTodo.updatedAt
    const firstCompletedAt = firstTodo.completedAt ?? firstTodo.updatedAt

    return (
      new Date(secondCompletedAt).getTime() -
      new Date(firstCompletedAt).getTime()
    )
  })

const NOTE_PREVIEW_LINES = 12

function NoteLines({ notes }: { notes: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [lines, setLines] = useState<string[]>(() =>
    notes
      .split('\n')
      .map((paragraph) => paragraph.trim())
      .filter(Boolean),
  )
  const [isExpanded, setIsExpanded] = useState(false)

  useEffect(() => {
    const container = containerRef.current

    if (!container) {
      return
    }

    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')

    if (!context) {
      return
    }

    const updateLines = () => {
      const containerWidth = container.clientWidth

      if (!containerWidth) {
        return
      }

      context.font = buildCanvasFont(window.getComputedStyle(container))

      const measuredLines = notes
        .split('\n')
        .map((paragraph) => paragraph.trim())
        .filter(Boolean)
        .flatMap((paragraph) =>
          splitParagraphByWidth(paragraph, containerWidth, context),
        )

      setLines(measuredLines)
    }

    updateLines()

    const resizeObserver = new ResizeObserver(() => {
      updateLines()
    })

    resizeObserver.observe(container)

    return () => {
      resizeObserver.disconnect()
    }
  }, [notes])

  const visibleLines = isExpanded ? lines : lines.slice(0, NOTE_PREVIEW_LINES)
  const hasHiddenLines = lines.length > NOTE_PREVIEW_LINES

  return (
    <div className="note-lines-wrap">
      <div className="note-lines" ref={containerRef} aria-label="Todo notes">
        {visibleLines.map((line, index) => (
          <p className="note-line" key={`${index}-${line}`}>
            {line}
          </p>
        ))}
      </div>

      {hasHiddenLines ? (
        <button
          className="read-more-button"
          type="button"
          onClick={() => setIsExpanded((currentValue) => !currentValue)}
          aria-expanded={isExpanded}
        >
          {isExpanded ? 'Show less' : `Read more (${lines.length - visibleLines.length} more lines)`}
        </button>
      ) : null}
    </div>
  )
}

function App() {
  const [todos, setTodos] = useState<Todo[]>(loadTodos)
  const [newTodo, setNewTodo] = useState<TodoDraft>(emptyDraft)
  const [editingTodoId, setEditingTodoId] = useState<string | null>(null)
  const [editingDraft, setEditingDraft] = useState<TodoDraft>(emptyDraft)
  const [createError, setCreateError] = useState('')
  const [editError, setEditError] = useState('')

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(todos))
  }, [todos])

  const activeTodos = sortActiveTodos(todos.filter((todo) => !todo.completed))
  const completedTodos = sortCompletedTodos(todos.filter((todo) => todo.completed))

  const handleCreateTodo = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const trimmedTitle = newTodo.title.trim()

    if (!trimmedTitle) {
      setCreateError('Write a title before adding a page to the notebook.')
      return
    }

    const now = new Date().toISOString()

    setTodos((currentTodos) => [
      {
        id: createTodoId(),
        title: trimmedTitle,
        notes: newTodo.notes.trim(),
        completed: false,
        createdAt: now,
        updatedAt: now,
        completedAt: null,
      },
      ...currentTodos,
    ])
    setNewTodo(emptyDraft())
    setCreateError('')
  }

  const beginEditing = (todo: Todo) => {
    setEditingTodoId(todo.id)
    setEditingDraft({
      title: todo.title,
      notes: todo.notes,
    })
    setEditError('')
  }

  const cancelEditing = () => {
    setEditingTodoId(null)
    setEditingDraft(emptyDraft())
    setEditError('')
  }

  const saveTodo = (todoId: string) => {
    const trimmedTitle = editingDraft.title.trim()

    if (!trimmedTitle) {
      setEditError('A notebook page still needs a title while editing.')
      return
    }

    const now = new Date().toISOString()

    setTodos((currentTodos) =>
      currentTodos.map((todo) =>
        todo.id === todoId
          ? {
              ...todo,
              title: trimmedTitle,
              notes: editingDraft.notes.trim(),
              updatedAt: now,
            }
          : todo,
      ),
    )

    cancelEditing()
    setEditError('')
  }

  const toggleTodoCompletion = (todoId: string) => {
    const now = new Date().toISOString()

    setTodos((currentTodos) =>
      currentTodos.map((todo) => {
        if (todo.id !== todoId) {
          return todo
        }

        const isCompleting = !todo.completed

        return {
          ...todo,
          completed: isCompleting,
          updatedAt: now,
          completedAt: isCompleting ? now : null,
        }
      }),
    )

    if (editingTodoId === todoId) {
      cancelEditing()
    }
  }

  const deleteTodo = (todoId: string) => {
    setTodos((currentTodos) =>
      currentTodos.filter((todo) => todo.id !== todoId),
    )

    if (editingTodoId === todoId) {
      cancelEditing()
    }
  }

  return (
    <main className="desk">
      <section className="notebook-shell">
        <header className="notebook-header">
          <h1>Notebook Todo</h1>
          <p className="subtitle">
            Keep today&apos;s tasks on paper-like pages you can write, revise,
            finish, and file away.
          </p>
        </header>

        <section className="composer" aria-labelledby="add-todo-heading">
          <div className="composer-heading">
            <div>
              <p className="section-kicker">Fresh page</p>
              <h2 id="add-todo-heading">Add something worth remembering</h2>
            </div>
            <p className="helper-copy">
              Titles are required. Notes are optional and live on the ruled
              lines below.
            </p>
          </div>

          <form className="composer-form" onSubmit={handleCreateTodo}>
            <label className="field">
              <span>Todo title</span>
              <input
                type="text"
                value={newTodo.title}
                onChange={(event) => {
                  setNewTodo((currentDraft) => ({
                    ...currentDraft,
                    title: event.target.value,
                  }))
                  if (createError) {
                    setCreateError('')
                  }
                }}
                placeholder="Pick up notebooks, ship mockups, call the printer..."
                maxLength={120}
              />
            </label>

            <label className="field">
              <span>Notes</span>
              <textarea
                value={newTodo.notes}
                onChange={(event) =>
                  setNewTodo((currentDraft) => ({
                    ...currentDraft,
                    notes: event.target.value,
                  }))
                }
                placeholder="Add the details you want on the page."
                rows={5}
              />
            </label>

            <div className="composer-footer">
              <div className="meta-chip" aria-live="polite">
                {activeTodos.length} active page
                {activeTodos.length === 1 ? '' : 's'}
              </div>
              <button className="primary-button" type="submit">
                Add to notebook
              </button>
            </div>

            {createError ? (
              <p className="form-error" role="alert">
                {createError}
              </p>
            ) : null}
          </form>
        </section>

        <section className="stack-section" aria-labelledby="active-todos-heading">
          <div className="stack-heading">
            <div>
              <p className="section-kicker">In progress</p>
              <h2 id="active-todos-heading">Active pages</h2>
            </div>
            <p className="section-count">{activeTodos.length} open</p>
          </div>

          {activeTodos.length ? (
            <div className="todo-grid">
              {activeTodos.map((todo) => {
                const isEditing = editingTodoId === todo.id

                return (
                  <article
                    className={`todo-card${isEditing ? ' is-editing' : ''}`}
                    key={todo.id}
                  >
                    <div className="page-margin" aria-hidden="true" />
                    <div className="page-content">
                      <div className="todo-meta">
                        <span>Created {new Date(todo.createdAt).toLocaleDateString()}</span>
                        <span>{todo.notes ? 'Lined page' : 'Quick note'}</span>
                      </div>

                      {isEditing ? (
                        <form
                          className="edit-form"
                          onSubmit={(event) => {
                            event.preventDefault()
                            saveTodo(todo.id)
                          }}
                        >
                          <label className="field">
                            <span>Todo title</span>
                            <input
                              type="text"
                              value={editingDraft.title}
                              onChange={(event) => {
                                setEditingDraft((currentDraft) => ({
                                  ...currentDraft,
                                  title: event.target.value,
                                }))
                                if (editError) {
                                  setEditError('')
                                }
                              }}
                              maxLength={120}
                            />
                          </label>

                          <label className="field">
                            <span>Notes</span>
                            <textarea
                              value={editingDraft.notes}
                              onChange={(event) =>
                                setEditingDraft((currentDraft) => ({
                                  ...currentDraft,
                                  notes: event.target.value,
                                }))
                              }
                              rows={6}
                            />
                          </label>

                          <div className="card-actions">
                            <button className="primary-button" type="submit">
                              Save page
                            </button>
                            <button
                              className="secondary-button"
                              type="button"
                              onClick={cancelEditing}
                            >
                              Cancel
                            </button>
                          </div>

                          {editError ? (
                            <p className="form-error" role="alert">
                              {editError}
                            </p>
                          ) : null}
                        </form>
                      ) : (
                        <>
                          <div className="todo-copy">
                            <div className="todo-heading">
                              <button
                                className="completion-toggle"
                                type="button"
                                onClick={() => toggleTodoCompletion(todo.id)}
                                aria-label={`Mark "${todo.title}" complete`}
                                aria-pressed={false}
                              />
                              <h3>{todo.title}</h3>
                            </div>
                            {todo.notes ? (
                              <NoteLines notes={todo.notes} />
                            ) : (
                              <p className="empty-notes">
                                No notes on this page yet.
                              </p>
                            )}
                          </div>

                          <div className="card-actions">
                            <button
                              className="secondary-button"
                              type="button"
                              onClick={() => beginEditing(todo)}
                            >
                              Edit
                            </button>
                            <button
                              className="ghost-button"
                              type="button"
                              onClick={() => deleteTodo(todo.id)}
                            >
                              Delete
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <div className="empty-state">
              <p className="empty-title">The notebook is clear.</p>
              <p>
                Add your first todo above and it will appear here as a fresh
                ruled page.
              </p>
            </div>
          )}
        </section>

        <section className="stack-section done-section" aria-labelledby="done-todos-heading">
          <div className="stack-heading">
            <div>
              <p className="section-kicker">Filed away</p>
              <h2 id="done-todos-heading">Done pages</h2>
            </div>
            <p className="section-count">{completedTodos.length} finished</p>
          </div>

          {completedTodos.length ? (
            <div className="todo-grid">
              {completedTodos.map((todo) => {
                return (
                  <article className="todo-card is-complete" key={todo.id}>
                    <div className="page-margin" aria-hidden="true" />
                    <div className="page-content">
                      <div className="todo-meta">
                        <span>
                          Finished{' '}
                          {new Date(
                            todo.completedAt ?? todo.updatedAt,
                          ).toLocaleDateString()}
                        </span>
                        <span>Archived page</span>
                      </div>

                      <div className="todo-copy">
                        <div className="todo-heading">
                          <button
                            className="completion-toggle is-complete"
                            type="button"
                            onClick={() => toggleTodoCompletion(todo.id)}
                            aria-label={`Mark "${todo.title}" active again`}
                            aria-pressed={true}
                          />
                          <h3>{todo.title}</h3>
                        </div>
                        {todo.notes ? (
                          <NoteLines notes={todo.notes} />
                        ) : (
                          <p className="empty-notes">
                            This page was completed without extra notes.
                          </p>
                        )}
                      </div>

                      <div className="card-actions">
                        <button
                          className="ghost-button"
                          type="button"
                          onClick={() => deleteTodo(todo.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <div className="empty-state is-done">
              <p className="empty-title">No completed pages yet.</p>
              <p>Finish a todo and it will be filed here in the done stack.</p>
            </div>
          )}
        </section>
      </section>
    </main>
  )
}

export default App
