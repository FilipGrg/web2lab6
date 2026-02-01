export function layout({ title, content }) {
    return `
    <div class="wrap">
      <h1>${title}</h1>
      ${content}
      <div class="card">
        
      </div>
    </div>
  `;
}

export function nav(current) {
    const link = (id, label) =>
        `<a href="#${id}" class="badge" style="text-decoration:none;color:inherit;${current === id ? 'border-color:#777' : ''}">${label}</a>`;
    return `<div class="row">${link('home', 'Home')}${link('scan', 'Scan')}${link('settings', 'Settings')}</div>`;
}
