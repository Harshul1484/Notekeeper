import Placeholder from "@tiptap/extension-placeholder";
import { Mark, Node, mergeAttributes } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";

/** Marks the format popup offers that StarterKit lacks; toggled with `toggleMark("subscript")`. */
const Subscript = Mark.create({
  name: "subscript",
  excludes: "superscript",
  parseHTML: () => [{ tag: "sub" }],
  renderHTML: ({ HTMLAttributes }) => ["sub", HTMLAttributes, 0],
});

const Superscript = Mark.create({
  name: "superscript",
  excludes: "subscript",
  parseHTML: () => [{ tag: "sup" }],
  renderHTML: ({ HTMLAttributes }) => ["sup", HTMLAttributes, 0],
});

/** An inline chip referencing a library item (`@title`), inserted by the @-picker. */
export const Mention = Node.create({
  name: "mention",
  group: "inline",
  inline: true,
  atom: true,
  selectable: false,
  addAttributes: () => ({
    id: { default: null, parseHTML: (el) => el.getAttribute("data-mention-id") },
    label: { default: "", parseHTML: (el) => el.getAttribute("data-label") ?? el.textContent },
  }),
  parseHTML: () => [{ tag: "span[data-mention-id]" }],
  renderHTML: ({ node, HTMLAttributes }) => [
    "span",
    mergeAttributes(HTMLAttributes, { "data-mention-id": node.attrs.id, "data-label": node.attrs.label, class: "mention" }),
    `@${node.attrs.label}`,
  ],
});

export const editorExtensions = (placeholder: string) => [StarterKit, TaskList, TaskItem.configure({ nested: true }), Subscript, Superscript, Mention, Placeholder.configure({ placeholder })];

/** The `@query` being typed before the cursor, if any. */
export function mentionQuery(text: string) {
  const m = /(?:^|\s)@([^\s@]*)$/.exec(text);
  return m ? { query: m[1], length: m[1].length + 1 } : null;
}
