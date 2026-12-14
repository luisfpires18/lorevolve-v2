// Gate rule. Functions may span 50 lines; React components (PascalCase functions that render JSX)
// may span 150. Blank and comment-only lines are not counted.
const LIMITS = { function: 50, component: 150 };

function functionName(node) {
  if (node.id) return node.id.name;
  const parent = node.parent;
  if (parent?.type === 'VariableDeclarator' && parent.id.type === 'Identifier') {
    return parent.id.name;
  }
  return '';
}

function countLines(sourceCode, node) {
  const lines = sourceCode.lines.slice(node.loc.start.line - 1, node.loc.end.line);
  return lines.filter((line) => {
    const text = line.trim();
    return text !== '' && !/^(\/\/|\/\*|\*)/.test(text);
  }).length;
}

/** @type {import('eslint').Rule.RuleModule} */
const functionSize = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      tooLong: '{{kind}} has {{count}} lines (max {{max}}).',
    },
  },
  create(context) {
    const stack = [];
    const enter = (node) => stack.push({ node, rendersJsx: false });
    const exit = () => {
      const { node, rendersJsx } = stack.pop();
      const kind = rendersJsx && /^[A-Z]/.test(functionName(node)) ? 'component' : 'function';
      const count = countLines(context.sourceCode, node);
      const max = LIMITS[kind];
      if (count > max) {
        context.report({ node, messageId: 'tooLong', data: { kind, count, max } });
      }
    };
    const markJsx = () => {
      const top = stack.at(-1);
      if (top) top.rendersJsx = true;
    };
    return {
      FunctionDeclaration: enter,
      FunctionExpression: enter,
      ArrowFunctionExpression: enter,
      'FunctionDeclaration:exit': exit,
      'FunctionExpression:exit': exit,
      'ArrowFunctionExpression:exit': exit,
      JSXElement: markJsx,
      JSXFragment: markJsx,
    };
  },
};

const plugin = { rules: { 'function-size': functionSize } };

export default plugin;
