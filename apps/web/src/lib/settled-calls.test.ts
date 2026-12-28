import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/*
 * Every client call of a server action goes through `settled` (`./settled.ts`).
 * A bare call is a rejection that replaces the page and loses typed text, and
 * nothing in the type system says so. This scan is the check.
 */

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function isActionModule(sf: ts.SourceFile): boolean {
  const first = sf.statements[0];
  return (
    first !== undefined &&
    ts.isExpressionStatement(first) &&
    ts.isStringLiteral(first.expression) &&
    first.expression.text === 'use server'
  );
}

function resolveSpecifier(from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith('@/')) base = path.join(SRC, spec.slice(2));
  else if (spec.startsWith('.')) base = path.resolve(path.dirname(from), spec);
  else return null;
  return [base, `${base}.ts`, `${base}.tsx`].find((candidate) => fs.existsSync(candidate)) ?? null;
}

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) out.push(full);
  }
  return out;
}

function parse(file: string, text: string): ts.SourceFile {
  return ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
}

/** The value names a file imports from action modules, by their local names. */
function actionImports(
  file: string,
  sf: ts.SourceFile,
  actionFiles: ReadonlySet<string>,
): Set<string> {
  const names = new Set<string>();
  for (const statement of sf.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
      continue;
    const target = resolveSpecifier(file, statement.moduleSpecifier.text);
    if (target === null || !actionFiles.has(target)) continue;
    const clause = statement.importClause;
    if (!clause || clause.isTypeOnly) continue;
    if (clause.name) names.add(clause.name.text);
    const bindings = clause.namedBindings;
    if (bindings && ts.isNamespaceImport(bindings)) names.add(bindings.name.text);
    if (bindings && ts.isNamedImports(bindings)) {
      for (const element of bindings.elements) {
        if (!element.isTypeOnly) names.add(element.name.text);
      }
    }
  }
  return names;
}

/**
 * Reports each use of an action name that is neither the first argument of a
 * call to `settled` nor the operand of a `typeof` type query. `path:line NAME`.
 */
export function bareActionUses(file: string, text: string, names: ReadonlySet<string>): string[] {
  const sf = parse(file, text);
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node)) return;
    if (ts.isIdentifier(node) && names.has(node.text) && !isOk(node)) {
      const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
      found.push(`${path.relative(SRC, file)}:${line + 1} ${node.text}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

function isOk(node: ts.Identifier): boolean {
  const parent = node.parent;
  if (ts.isTypeQueryNode(parent)) return true;
  // `settled(NAME)`: the name is the first argument of a call to `settled`.
  return (
    ts.isCallExpression(parent) &&
    ts.isIdentifier(parent.expression) &&
    parent.expression.text === 'settled' &&
    parent.arguments[0] === node
  );
}

function scan(files: Map<string, string>): { violations: string[]; wrapped: number } {
  const actionFiles = new Set<string>();
  const parsed = new Map<string, ts.SourceFile>();
  for (const [file, text] of files) {
    const sf = parse(file, text);
    parsed.set(file, sf);
    if (isActionModule(sf)) actionFiles.add(file);
  }
  const all: string[] = [];
  let wrapped = 0;
  for (const [file, sf] of parsed) {
    if (actionFiles.has(file)) continue;
    const names = actionImports(file, sf, actionFiles);
    if (names.size === 0) continue;
    all.push(...bareActionUses(file, files.get(file) ?? '', names));
    const countWrapped = (node: ts.Node): void => {
      if (
        ts.isIdentifier(node) &&
        names.has(node.text) &&
        isOk(node) &&
        !ts.isTypeQueryNode(node.parent)
      ) {
        wrapped += 1;
      }
      ts.forEachChild(node, countWrapped);
    };
    countWrapped(sf);
  }
  return { violations: all, wrapped };
}

describe('client calls of server actions', () => {
  it('wrap every server action in settled', () => {
    const files = new Map<string, string>();
    for (const file of walk(SRC)) files.set(file, fs.readFileSync(file, 'utf8'));

    const result = scan(files);

    expect(
      result.violations,
      "wrap the server action in settled from '@/lib/settled': settled(action)(...)",
    ).toEqual([]);
    expect(result.wrapped).toBeGreaterThan(40);
  });

  it('reports a bare call and not a wrapped one', () => {
    const file = path.join(SRC, 'example.tsx');
    const names = new Set(['saveThing']);
    const text = [
      "import { saveThing } from '@/lib/actions';",
      'async function a() {',
      '  await saveThing({ id: 1 });',
      '  await settled(saveThing)({ id: 2 });',
      '}',
    ].join('\n');

    expect(bareActionUses(file, text, names)).toEqual([`${path.relative(SRC, file)}:3 saveThing`]);
  });
});
