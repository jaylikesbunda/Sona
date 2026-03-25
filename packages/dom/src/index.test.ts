import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { createSignal, computed, effect } from '@untitled/core';
import { createElement, createText, insert, show, each } from '../src/index.js';

let container: HTMLDivElement;

beforeAll(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
});

afterAll(() => {
  document.body.removeChild(container);
});

describe('createElement', () => {
  it('should create element with tag', () => {
    const el = createElement('div');
    expect(el.tagName).toBe('DIV');
  });

  it('should set static attributes', () => {
    const el = createElement('div', { id: 'test', 'data-value': '123' });
    expect(el.id).toBe('test');
    expect(el.getAttribute('data-value')).toBe('123');
  });

  it('should set class', () => {
    const el = createElement('div', { class: 'foo bar' });
    expect(el.className).toBe('foo bar');
  });

  it('should set reactive class', () => {
    const [cls, setCls] = createSignal('foo');
    const el = createElement('div', { class: cls });
    expect(el.className).toBe('foo');
    setCls('bar');
    expect(el.className).toBe('bar');
  });

  it('should set static children', () => {
    const el = createElement('div', null, 'Hello', ' ', 'World');
    expect(el.textContent).toBe('Hello World');
  });

  it('should set reactive children', () => {
    const [text, setText] = createSignal('Hello');
    const el = createElement('div', null, text);
    expect(el.textContent).toBe('Hello');
    setText('World');
    expect(el.textContent).toBe('World');
  });

  it('should handle event listeners', () => {
    let clicked = false;
    const el = createElement('button', { onClick: () => { clicked = true; } });
    el.click();
    expect(clicked).toBe(true);
  });

  it('should handle refs', () => {
    let ref: HTMLElement | null = null;
    const el = createElement('div', { ref: (e: HTMLElement) => { ref = e; } });
    expect(ref).toBe(el);
  });
});

describe('createText', () => {
  it('should create static text node', () => {
    const text = createText('Hello');
    expect(text.textContent).toBe('Hello');
  });

  it('should create reactive text node', () => {
    const [value, setValue] = createSignal('Hello');
    const text = createText(value);
    expect(text.textContent).toBe('Hello');
    setValue('World');
    expect(text.textContent).toBe('World');
  });
});

describe('insert', () => {
  it('should insert static content', () => {
    const parent = document.createElement('div');
    insert(parent, 'Hello');
    expect(parent.textContent).toBe('Hello');
  });

  it('should insert reactive content', () => {
    const parent = document.createElement('div');
    const [text, setText] = createSignal('Hello');
    insert(parent, text);
    expect(parent.textContent).toBe('Hello');
    setText('World');
    expect(parent.textContent).toBe('World');
  });
});

describe('show', () => {
  it('should show content when true', () => {
    const [visible, setVisible] = createSignal(true);
    const node = show(visible, () => createElement('span', null, 'Visible'));
    container.appendChild(node);
    expect(container.querySelector('span')?.textContent).toBe('Visible');
  });

  it('should hide content when false', () => {
    container.innerHTML = '';
    const [visible, setVisible] = createSignal(false);
    const node = show(visible, () => createElement('span', null, 'Visible'));
    container.appendChild(node);
    expect(container.querySelector('span')).toBeNull();
  });

  it('should toggle visibility', () => {
    container.innerHTML = '';
    const [visible, setVisible] = createSignal(false);
    const node = show(visible, () => createElement('span', null, 'Visible'));
    container.appendChild(node);
    expect(container.querySelector('span')).toBeNull();
    setVisible(true);
    expect(container.querySelector('span')?.textContent).toBe('Visible');
    setVisible(false);
    expect(container.querySelector('span')).toBeNull();
  });
});

describe('each', () => {
  it('should render list', () => {
    const [items] = createSignal([1, 2, 3]);
    const node = each(items, (item) => createElement('li', null, item));
    container.innerHTML = '';
    container.appendChild(node);
    const lis = container.querySelectorAll('li');
    expect(lis.length).toBe(3);
    expect(lis[0].textContent).toBe('1');
    expect(lis[1].textContent).toBe('2');
    expect(lis[2].textContent).toBe('3');
  });

  it('should update list', () => {
    const [items, setItems] = createSignal([1, 2, 3]);
    const node = each(items, (item) => createElement('li', null, item));
    container.innerHTML = '';
    container.appendChild(node);
    
    setItems([1, 2, 3, 4]);
    const lis = container.querySelectorAll('li');
    expect(lis.length).toBe(4);
    expect(lis[3].textContent).toBe('4');
  });
});
