const root = document.querySelector<HTMLDivElement>('#root');

if (!root) {
  throw new Error('Missing #root element');
}

root.innerHTML = `
  <main>
    <h1>Hello from your new app</h1>
    <p>Edit <code>src/main.ts</code> and push to <code>main</code> to publish an image.</p>
  </main>
`;

const style = document.createElement('style');
style.textContent = `
  :root {
    color-scheme: light dark;
    font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
  }
  body {
    margin: 0;
    min-height: 100vh;
    display: grid;
    place-items: center;
  }
  main {
    padding: 2rem;
    text-align: center;
  }
  h1 {
    margin: 0 0 0.5rem;
    font-size: 1.5rem;
  }
  p {
    margin: 0;
    opacity: 0.7;
  }
`;
document.head.append(style);
