// Markdown documents are bundled into the app as strings (babel-plugin-inline-import).
declare module '*.md' {
  const content: string;
  export default content;
}
