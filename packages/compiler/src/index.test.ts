import { describe, it, expect } from 'vitest';
import { transform } from '../src/index.js';

describe('transform', () => {
  it('should transform simple element', () => {
    const result = transform('<div />');
    expect(result.code).toContain('createElement("div"');
  });

  it('should transform element with props', () => {
    const result = transform('<div id="test" class="foo" />');
    expect(result.code).toContain('"id": "test"');
    expect(result.code).toContain('"class": "foo"');
  });

  it('should transform className to class', () => {
    const result = transform('<div className="foo" />');
    expect(result.code).toContain('"class": "foo"');
    expect(result.code).not.toContain('className');
  });

  it('should transform htmlFor to for', () => {
    const result = transform('<label htmlFor="email" />');
    expect(result.code).toContain('"for": "email"');
    expect(result.code).not.toContain('htmlFor');
  });

  it('should transform element with children', () => {
    const result = transform('<div>Hello World</div>');
    expect(result.code).toContain('"Hello World"');
  });

  it('should transform nested elements', () => {
    const result = transform('<div><span>Test</span></div>');
    expect(result.code).toContain('createElement("span"');
    expect(result.code).toContain('createElement("div"');
  });

  it('should transform expression children', () => {
    const result = transform('<div>{count}</div>');
    expect(result.code).toContain('count');
  });

  it('should transform expression attributes', () => {
    const result = transform('<div id={dynamicId} />');
    expect(result.code).toContain('"id": dynamicId');
  });

  it('should add import for createElement', () => {
    const result = transform('<div />');
    expect(result.code).toContain('import { createElement } from "@sona/dom"');
  });

  it('should handle boolean attributes', () => {
    const result = transform('<input disabled />');
    expect(result.code).toContain('"disabled": true');
  });

  it('should handle spread attributes', () => {
    const result = transform('<div {...props} />');
    expect(result.code).toContain('...props');
  });

  it('should handle fragment', () => {
    const result = transform('<><span>A</span><span>B</span></>');
    expect(result.code).toContain('createFragment');
  });
});
