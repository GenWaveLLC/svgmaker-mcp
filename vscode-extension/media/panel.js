// The SVGMaker sidebar page: account line, action form and results. Talks to panel.ts by messages.
(function () {
  const vscode = acquireVsCodeApi();
  const MODES = [
    { id: 'generate', label: 'Generate', run: 'Generate SVG' },
    { id: 'edit', label: 'Edit', run: 'Edit with AI' },
    { id: 'convert', label: 'Convert', run: 'Convert to SVG' },
    { id: 'removeBackground', label: 'Remove BG', run: 'Remove background' },
  ];
  const saved = vscode.getState() || {};
  const state = {
    mode: saved.mode || 'generate',
    prompts: saved.prompts || { generate: '', edit: '' },
    /** The tab whose run is in progress, so its text is cleared when the result comes. */
    running: null,
    quality: saved.quality || 'medium',
    aspectRatio: saved.aspectRatio || 'auto',
    background: saved.background || 'auto',
    source: null,
    account: { signedIn: false },
    busy: null,
    error: null,
    results: [],
  };
  const keep = () =>
    vscode.setState({
      mode: state.mode,
      prompts: state.prompts,
      quality: state.quality,
      aspectRatio: state.aspectRatio,
      background: state.background,
    });

  /** Creates an element with attributes and children; strings become text nodes. */
  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs || {})) {
      if (key === 'onClick') node.addEventListener('click', value);
      else if (key === 'onInput') node.addEventListener('input', value);
      else if (key === 'onChange') node.addEventListener('change', value);
      else if (value === true) node.setAttribute(key, '');
      else if (value !== false && value != null) node.setAttribute(key, value);
    }
    for (const child of children.flat()) {
      if (child == null || child === false) continue;
      node.append(typeof child === 'string' ? document.createTextNode(child) : child);
    }
    return node;
  }

  const svgDataUri = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

  function select(label, key, options) {
    return el(
      'label',
      { class: 'field' },
      el('span', {}, label),
      el(
        'select',
        {
          onChange: (e) => {
            state[key] = e.target.value;
            keep();
          },
          disabled: !!state.busy,
        },
        options.map(([value, text]) => el('option', { value, selected: state[key] === value }, text))
      )
    );
  }

  function accountView() {
    const a = state.account;
    if (!a.signedIn) {
      return el(
        'section',
        { class: 'account' },
        el('p', {}, 'Sign in with an SVGMaker API key to make SVGs here.'),
        el('button', { onClick: () => vscode.postMessage({ type: 'signIn' }) }, 'Sign in'),
        el(
          'button',
          { class: 'secondary', onClick: () => vscode.postMessage({ type: 'openAccount' }) },
          'Get an API key'
        )
      );
    }
    return el(
      'section',
      { class: 'account row' },
      el(
        'div',
        { class: 'grow' },
        el('div', { class: 'email', title: a.email || '' }, a.email || 'Signed in'),
        el('div', { class: 'muted' }, typeof a.credits === 'number' ? `${a.credits} credits` : '')
      ),
      el(
        'button',
        { class: 'secondary small', onClick: () => vscode.postMessage({ type: 'getCredits' }) },
        'Get credits'
      ),
      el(
        'button',
        {
          class: 'link small',
          title: 'Sign out',
          onClick: () => vscode.postMessage({ type: 'signOut' }),
        },
        'Sign out'
      )
    );
  }

  function sourceView() {
    if (state.mode === 'generate') return null;
    const s = state.source;
    return el(
      'section',
      { class: 'source row' },
      s
        ? el('img', { class: 'thumb', src: s.thumbnail, alt: '' })
        : el('div', { class: 'thumb empty' }, '?'),
      el('div', { class: 'grow name' }, s ? s.name : 'No image picked'),
      el(
        'button',
        {
          class: 'secondary small',
          disabled: !!state.busy,
          onClick: () => vscode.postMessage({ type: 'pickImage' }),
        },
        s ? 'Change' : 'Choose image'
      )
    );
  }

  function formView() {
    const mode = MODES.find((m) => m.id === state.mode);
    const needsPrompt = state.mode === 'generate' || state.mode === 'edit';
    return el(
      'section',
      { class: 'form' },
      el(
        'div',
        { class: 'tabs', role: 'tablist' },
        MODES.map((m) =>
          el(
            'button',
            {
              role: 'tab',
              class: m.id === state.mode ? 'tab active' : 'tab',
              'data-mode': m.id,
              'aria-selected': m.id === state.mode ? 'true' : 'false',
              disabled: !!state.busy,
              onClick: () => {
                state.mode = m.id;
                state.error = null;
                keep();
                render();
              },
            },
            m.label
          )
        )
      ),
      sourceView(),
      needsPrompt &&
        el('textarea', {
          rows: 4,
          placeholder:
            state.mode === 'generate'
              ? 'Describe the SVG, for example "a minimal rocket icon, flat colours"'
              : 'What should change?',
          disabled: !!state.busy,
          onInput: (e) => {
            state.prompts[state.mode] = e.target.value;
            keep();
          },
        }),
      needsPrompt &&
        el(
          'div',
          { class: 'options' },
          select('Quality', 'quality', [
            ['low', 'Low'],
            ['medium', 'Medium'],
            ['high', 'High'],
          ]),
          select('Shape', 'aspectRatio', [
            ['auto', 'Auto'],
            ['square', 'Square'],
            ['portrait', 'Portrait'],
            ['landscape', 'Landscape'],
          ]),
          select('Background', 'background', [
            ['auto', 'Auto'],
            ['transparent', 'Transparent'],
            ['opaque', 'Solid'],
          ])
        ),
      el(
        'button',
        { class: 'run', disabled: !!state.busy, onClick: run },
        state.busy ? `${state.busy}…` : mode.run
      ),
      state.busy && el('div', { class: 'progress', role: 'progressbar' }),
      state.error &&
        el(
          'div',
          { class: 'error', role: 'alert' },
          state.error.message,
          state.error.action === 'signIn' &&
            el('button', { class: 'link', onClick: () => vscode.postMessage({ type: 'signIn' }) }, 'Sign in'),
          state.error.action === 'getCredits' &&
            el(
              'button',
              { class: 'link', onClick: () => vscode.postMessage({ type: 'getCredits' }) },
              'Get credits'
            )
        ),
      el('p', { class: 'muted note' }, 'Each action uses SVGMaker credits.')
    );
  }

  function resultView(r) {
    return el(
      'article',
      { class: 'result' },
      el('img', { class: 'art checker', src: svgDataUri(r.svg), alt: r.name }),
      el(
        'div',
        { class: 'meta' },
        el('span', { class: 'name', title: r.name }, `${r.name}.svg`),
        r.creditCost ? el('span', { class: 'muted' }, `${r.creditCost} credits`) : null
      ),
      r.savedTo && el('div', { class: 'muted saved' }, `Saved to ${r.savedTo}`),
      el(
        'div',
        { class: 'actions' },
        el('button', { class: 'small', onClick: () => vscode.postMessage({ type: 'save', id: r.id }) }, 'Save'),
        el(
          'button',
          { class: 'secondary small', onClick: () => vscode.postMessage({ type: 'copy', id: r.id }) },
          'Copy code'
        ),
        r.generationId &&
          el(
            'button',
            {
              class: 'secondary small',
              disabled: !!state.busy,
              onClick: () => {
                state.mode = 'edit';
                state.source = {
                  generationId: r.generationId,
                  name: r.name,
                  thumbnail: svgDataUri(r.svg),
                  value: { generationId: r.generationId, name: r.name },
                };
                keep();
                render();
                window.scrollTo(0, 0);
              },
            },
            'Edit this'
          ),
        r.savedTo &&
          el(
            'button',
            { class: 'secondary small', onClick: () => vscode.postMessage({ type: 'openFile', id: r.id }) },
            'Preview'
          )
      )
    );
  }

  function render() {
    document.body.dataset.mode = state.mode;
    const parts = [
      accountView(),
      state.account.signedIn ? formView() : null,
      state.results.length
        ? el('section', { class: 'results' }, el('h2', {}, 'Results'), state.results.map(resultView))
        : null,
    ];
    document.body.replaceChildren(...parts.filter(Boolean));
    const textarea = document.querySelector('textarea');
    if (textarea) textarea.value = state.prompts[state.mode] || '';
  }

  function run() {
    state.error = null;
    state.running = state.mode;
    vscode.postMessage({
      type: 'run',
      mode: state.mode,
      prompt: state.prompts[state.mode] || '',
      quality: state.quality,
      aspectRatio: state.aspectRatio,
      background: state.background,
      source: state.source ? state.source.value : undefined,
    });
  }

  window.addEventListener('message', (event) => {
    const m = event.data;
    switch (m.type) {
      case 'account':
        state.account = m.state;
        break;
      case 'results':
        state.results = m.results;
        break;
      case 'result':
        if (state.running && state.running in state.prompts) {
          state.prompts[state.running] = '';
          keep();
        }
        state.running = null;
        state.results.unshift(m.result);
        state.results.splice(20);
        break;
      case 'saved': {
        const r = state.results.find((x) => x.id === m.id);
        if (r) r.savedTo = m.path;
        break;
      }
      case 'picked':
        state.source = { name: m.name, thumbnail: m.thumbnail, value: m.source, isSvg: m.isSvg };
        if (m.isSvg && state.mode === 'convert') state.mode = 'edit';
        state.error = null;
        break;
      case 'busy':
        state.busy = m.title;
        state.error = null;
        break;
      case 'idle':
        state.busy = null;
        state.running = null;
        break;
      case 'error':
        state.running = null;
        state.error = { message: m.message, action: m.action };
        break;
      default:
        return;
    }
    render();
  });

  render();
  vscode.postMessage({ type: 'ready' });
})();
