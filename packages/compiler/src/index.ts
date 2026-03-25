import { parse } from '@babel/parser';
import traverse from '@babel/traverse';
import * as t from '@babel/types';
import generate from '@babel/generator';

interface TransformOptions {
  filename?: string;
  runtime?: 'automatic' | 'classic';
  importSource?: string;
}

function transformJSXElementToCall(
  node: t.JSXElement,
  importSource: string
): t.CallExpression {
  const openingElement = node.openingElement;
  if (t.isJSXNamespacedName(openingElement.name)) {
    throw new Error('JSX namespace tags are not supported');
  }
  const tagName = getTagName(openingElement.name);

  const props: t.ObjectExpression['properties'] = [];
  const children: t.Expression[] = [];

  if (openingElement.attributes) {
    for (const attr of openingElement.attributes) {
      if (t.isJSXAttribute(attr)) {
        const attrName = getAttributeName(attr.name);
        const attrValue = getAttributeValue(attr.value ?? null);

        if (attrName === 'key') {
          continue;
        }

        props.push(t.objectProperty(t.stringLiteral(attrName), attrValue));
      } else if (t.isJSXSpreadAttribute(attr)) {
        props.push(t.spreadElement(attr.argument));
      }
    }
  }

  for (const child of node.children) {
    const expr = transformJSXChild(child, importSource);
    if (expr) {
      children.push(expr);
    }
  }

  const propsArg = props.length > 0 ? t.objectExpression(props) : t.nullLiteral();

  return t.callExpression(
    t.identifier('createElement'),
    [
      t.stringLiteral(tagName),
      propsArg,
      ...children,
    ]
  );
}

function transformJSXFragmentToCall(
  node: t.JSXFragment,
  importSource: string
): t.CallExpression {
  const children: t.Expression[] = [];

  for (const child of node.children) {
    const expr = transformJSXChild(child, importSource);
    if (expr) {
      children.push(expr);
    }
  }

  return t.callExpression(
    t.identifier('createFragment'),
    children
  );
}

function transformJSXChild(
  child: t.JSXText | t.JSXExpressionContainer | t.JSXSpreadChild | t.JSXElement | t.JSXFragment,
  importSource: string
): t.Expression | null {
  if (t.isJSXText(child)) {
    const text = child.value.trim();
    if (text === '') {
      return null;
    }
    return t.stringLiteral(text);
  }

  if (t.isJSXExpressionContainer(child)) {
    if (t.isJSXEmptyExpression(child.expression)) {
      return null;
    }
    return child.expression as t.Expression;
  }

  if (t.isJSXSpreadChild(child)) {
    return child.expression;
  }

  if (t.isJSXElement(child)) {
    return transformJSXElementToCall(child, importSource);
  }

  if (t.isJSXFragment(child)) {
    return transformJSXFragmentToCall(child, importSource);
  }

  return null;
}

export function transform(code: string, options: TransformOptions = {}): { code: string } {
  const ast = parse(code, {
    sourceType: 'module',
    plugins: ['jsx', 'typescript'],
    sourceFilename: options.filename,
  });

  const importSource = options.importSource ?? '@sona/dom';
  let needsCreateElement = false;

  traverse(ast, {
    JSXElement(path) {
      needsCreateElement = true;
      const callExpr = transformJSXElementToCall(path.node, importSource);
      path.replaceWith(callExpr);
    },

    JSXFragment(path) {
      const callExpr = transformJSXFragmentToCall(path.node, importSource);
      path.replaceWith(callExpr);
    },
  });

  if (needsCreateElement) {
    const importDeclaration = t.importDeclaration(
      [t.importSpecifier(t.identifier('createElement'), t.identifier('createElement'))],
      t.stringLiteral(importSource)
    );

    (ast.program as t.Program).body.unshift(importDeclaration);
  }

  const output = generate(ast, {
    compact: false,
    sourceMaps: false,
  });

  return { code: output.code };
}

function getTagName(name: t.JSXMemberExpression | t.JSXIdentifier): string {
  if (t.isJSXIdentifier(name)) {
    return name.name;
  }
  throw new Error('Member expressions in JSX tags are not yet supported');
}

function getAttributeName(name: t.JSXIdentifier | t.JSXNamespacedName): string {
  if (t.isJSXIdentifier(name)) {
    if (name.name === 'className') {
      return 'class';
    }
    if (name.name === 'htmlFor') {
      return 'for';
    }
    return name.name;
  }
  return `${name.namespace.name}:${name.name.name}`;
}

type JSXAttrValue = t.StringLiteral | t.JSXExpressionContainer | t.JSXElement | t.JSXFragment | null | undefined;

function getAttributeValue(value: JSXAttrValue): t.Expression {
  if (value === null || value === undefined) {
    return t.booleanLiteral(true);
  }
  if (t.isStringLiteral(value)) {
    return value;
  }
  if (t.isJSXExpressionContainer(value)) {
    if (t.isJSXEmptyExpression(value.expression)) {
      return t.nullLiteral();
    }
    return value.expression as t.Expression;
  }
  return t.nullLiteral();
}

export function createFragment(...children: t.Expression[]): t.Expression {
  return t.arrayExpression(children);
}
