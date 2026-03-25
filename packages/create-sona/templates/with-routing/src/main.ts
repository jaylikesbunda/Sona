import { createSignal } from '@sona/core';
import { createElement, createRoot } from '@sona/dom';
import { createRouter, Link } from '@sona/router';

function Home() {
  return createElement('div', { class: 'page' },
    createElement('h1', null, 'Home'),
    createElement('p', null, 'Welcome to your Sona app!'),
    createElement('nav', null,
      Link({ href: '/', class: 'link' }, createElement('span', null, 'Home')),
      Link({ href: '/about', class: 'link' }, createElement('span', null, 'About')),
      Link({ href: '/users/42', class: 'link' }, createElement('span', null, 'User #42'))
    )
  );
}

function About() {
  return createElement('div', { class: 'page' },
    createElement('h1', null, 'About'),
    createElement('p', null, 'Sona is a fine-grained reactive UI framework.'),
    createElement('nav', null,
      Link({ href: '/', class: 'link' }, createElement('span', null, 'Home')),
      Link({ href: '/about', class: 'link' }, createElement('span', null, 'About'))
    )
  );
}

function User() {
  return createElement('div', { class: 'page' },
    createElement('h1', null, 'User Profile'),
    createElement('p', null, 'Dynamic route work!'),
    createElement('nav', null,
      Link({ href: '/', class: 'link' }, createElement('span', null, 'Home'))
    )
  );
}

function NotFound() {
  return createElement('div', { class: 'page' },
    createElement('h1', null, '404'),
    createElement('p', null, 'Page not found'),
    createElement('nav', null,
      Link({ href: '/', class: 'link' }, createElement('span', null, 'Go Home'))
    )
  );
}

const routes = [
  { path: '/', component: Home },
  { path: '/about', component: About },
  { path: '/users/:id', component: User },
];

const Router = createRouter({ routes });

function App() {
  return createElement('div', { class: 'app' },
    Router()
  );
}

const styles = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: system-ui, -apple-system, sans-serif;
    min-height: 100vh;
    background: linear-gradient(135deg, #0a0a0f, #1a1a2e);
    color: #e4e4e7;
  }
  .app { min-height: 100vh; display: flex; flex-direction: column; }
  .page { padding: 2rem; }
  h1 {
    margin-bottom: 1rem;
    background: linear-gradient(135deg, #6366f1, #818cf8);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }
  p { margin: 0.5rem 0; color: #a1a1aa; }
  nav { margin-top: 1.5rem; display: flex; gap: 1rem; }
  .link {
    padding: 0.5rem 1rem;
    background: rgba(99, 102, 241, 0.2);
    color: #818cf8;
    text-decoration: none;
    border-radius: 6px;
    transition: all 0.15s;
  }
  .link:hover { background: rgba(99, 102, 241, 0.4); }
`;

document.head.appendChild(document.createElement('style')).textContent = styles;

createRoot(document.getElementById('app')!, () => App());
