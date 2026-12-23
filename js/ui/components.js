export function h(tag, attributes = {}, children = []) {
  const node = document.createElement(tag);
  const attrs = attributes && typeof attributes === 'object' ? attributes : {};
  const childList = Array.isArray(children) ? children : [children];

  for (const [name, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (name === 'className' || name === 'class') node.className = String(value);
    else if (name === 'text') node.textContent = String(value);
    else if (name === 'value') node.value = String(value);
    else if (name === 'checked') node.checked = Boolean(value);
    else if (name === 'disabled') node.disabled = Boolean(value);
    else if (name === 'selected') node.selected = Boolean(value);
    else if (name === 'dataset') {
      for (const [key, dataValue] of Object.entries(value || {})) node.dataset[key] = String(dataValue);
    } else if (name.startsWith('on') && typeof value === 'function') {
      node.addEventListener(name.slice(2).toLowerCase(), value);
    } else if (name === 'htmlFor') node.htmlFor = String(value);
    else if (name === 'noValidate') node.noValidate = Boolean(value);
    else if (value === true) node.setAttribute(name, '');
    else node.setAttribute(name, String(value));
  }

  appendChildren(node, childList);
  return node;
}

export function appendChildren(node, children = []) {
  for (const child of Array.isArray(children) ? children : [children]) {
    if (child === null || child === undefined || child === false) continue;
    if (child instanceof Node) node.appendChild(child);
    else node.appendChild(document.createTextNode(String(child))); // User content is always text, never HTML.
  }
  return node;
}

export function clear(node) {
  while (node?.firstChild) node.removeChild(node.firstChild);
  return node;
}

export function text(value) {
  return document.createTextNode(String(value ?? ''));
}

export function icon(name, className = '') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '20');
  svg.setAttribute('height', '20');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  if (className) svg.setAttribute('class', className);

  const paths = {
    dashboard: ['M3 3h7v7H3z', 'M14 3h7v4h-7z', 'M14 11h7v10h-7z', 'M3 14h7v7H3z'],
    add: ['M12 5v14', 'M5 12h14', 'M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z'],
    history: ['M3 12a9 9 0 1 0 3-6.7', 'M3 4v5h5', 'M12 7v5l3 2'],
    analytics: ['M4 19V5', 'M4 19h16', 'M7 15l3-3 3 2 5-7', 'M18 7h-3', 'M18 7v3'],
    goals: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 1 0 18z', 'M12 17a5 5 0 1 0 0-10 5 5 0 0 1 0 10z', 'M12 12h.01'],
    review: ['M9 11l3 3L22 4', 'M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11'],
    more: ['M4 4h7v7H4z', 'M13 4h7v7h-7z', 'M4 13h7v7H4z', 'M13 13h7v7h-7z'],
    topics: ['M4 19.5A2.5 2.5 0 0 1 6.5 17H20', 'M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z'],
    plan: ['M3 4h18v18H3z', 'M16 2v4', 'M8 2v4', 'M3 10h18', 'M9 15l2 2 4-5'],
    insights: ['M12 3l1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5z', 'M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z', 'M5 14l1 3 3 1-3 1-1 3-1-3-3-1 3-1z'],
    settings: ['M12 15a3 3 0 1 0 0-6 3 3 0 0 1 0 6z', 'M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6V21h-4v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1-2.8-2.8.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1H3v-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1 2.8-2.8.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6V3h4v.1a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1 2.8 2.8-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.1v4h-.1a1.7 1.7 0 0 0-1.6 1z'],
    about: ['M12 16v-4', 'M12 8h.01', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 1 0 18z'],
    search: ['M21 21l-4.3-4.3', 'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 1 0 15z'],
    trash: ['M3 6h18', 'M8 6V4h8v2', 'M19 6l-1 14H6L5 6', 'M10 11v5', 'M14 11v5'],
    edit: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'],
    download: ['M12 3v12', 'M7 10l5 5 5-5', 'M5 21h14'],
    upload: ['M12 21V9', 'M7 14l5-5 5 5', 'M5 3h14'],
    spark: ['M12 3l1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5z', 'M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z'],
    check: ['M20 6L9 17l-5-5'],
    calendar: ['M3 4h18v18H3z', 'M16 2v4', 'M8 2v4', 'M3 10h18'],
  };

  for (const d of paths[name] || paths.spark) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    svg.appendChild(path);
  }
  return svg;
}

export function statCard({ label, value, hint = '', iconName = 'spark', accent = '' }) {
  return h('article', { className: `card stat-card ${accent}`.trim() }, [
    h('div', { className: 'stat-icon' }, [icon(iconName)]),
    h('div', { className: 'stat-copy' }, [
      h('p', { className: 'stat-label', text: label }),
      h('p', { className: 'stat-value', text: value }),
      hint ? h('p', { className: 'stat-hint muted', text: hint }) : null,
    ]),
  ]);
}

export function sectionHeader(title, subtitle = '', actions = []) {
  return h('div', { className: 'section-header' }, [
    h('div', {}, [h('h2', { text: title }), subtitle ? h('p', { className: 'muted', text: subtitle }) : null]),
    actions.length ? h('div', { className: 'section-actions' }, actions) : null,
  ]);
}

export function emptyState({ title = 'Nothing here yet', message = 'Add a study session to see insights.', iconName = 'spark', actionLabel = '', onAction = null }) {
  return h('div', { className: 'empty-state', role: 'status' }, [
    h('div', { className: 'empty-icon' }, [icon(iconName)]),
    h('h3', { text: title }),
    h('p', { className: 'muted', text: message }),
    actionLabel && onAction ? h('button', { className: 'btn btn-primary', type: 'button', onClick: onAction, text: actionLabel }) : null,
  ]);
}

export function progressBar({ percentage = 0, label = 'Progress', valueText = '', type = 'progress' }) {
  const safePercentage = Number.isFinite(Number(percentage)) ? Math.max(0, Math.min(100, Number(percentage))) : 0;
  const track = h('div', { className: 'progress-track', role: 'progressbar', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(safePercentage)), 'aria-valuetext': valueText || `${Math.round(safePercentage)}%` }, [
    h('div', { className: `progress-fill progress-${type}` }),
  ]);
  track.firstChild.style.width = `${safePercentage}%`;
  return track;
}

export function alertCard(alert) {
  const type = ['warning', 'success', 'info', 'suggestion'].includes(alert.type) ? alert.type : 'info';
  return h('article', { className: `alert alert-${type}` }, [
    h('div', { className: 'alert-icon' }, [icon(type === 'success' ? 'check' : type === 'suggestion' ? 'spark' : 'insights')]),
    h('div', { className: 'alert-copy' }, [
      h('h3', { text: alert.title || 'Insight' }),
      h('p', { text: alert.message || '' }),
      alert.rule ? h('small', { className: 'muted', text: `Why: ${alert.rule}` }) : null,
    ]),
  ]);
}

export function confidenceBadge(value) {
  return h('span', { className: `confidence-badge confidence-${value}`, title: `Confidence ${value} out of 5`, text: `${value}/5` });
}

/** Responsive native-SVG horizontal bar chart. All labels are assigned with textContent. */
export function renderSvgBarChart(rows = [], { title = 'Chart', valueKey = 'value', labelKey = 'label', formatValue = (value) => String(value), width = 760, rowHeight = 38 } = {}) {
  const safeRows = Array.isArray(rows) ? rows : [];
  if (safeRows.length === 0) return emptyState({ title: 'No chart data yet', message: 'Add records to see this visualization.', iconName: 'analytics' });

  const left = Math.min(190, Math.max(112, width * 0.24));
  const right = 70;
  const top = 18;
  const chartWidth = Math.max(100, width - left - right);
  const height = top * 2 + safeRows.length * rowHeight;
  const numericValues = safeRows.map((row) => Math.max(0, Number(row[valueKey]) || 0));
  const maxValue = Math.max(1, ...numericValues);

  const dataSummary = safeRows.slice(0, 6)
    .map((row) => `${String(row[labelKey] ?? '')}: ${formatValue(Math.max(0, Number(row[valueKey]) || 0))}`)
    .join('; ');
  const accessibleLabel = `${title}.${dataSummary ? ` ${dataSummary}` : ''}`.slice(0, 300);

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'svg-chart');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('width', '100%');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', accessibleLabel);
  svg.setAttribute('preserveAspectRatio', 'xMinYMin meet');

  const svgTitle = document.createElementNS('http://www.w3.org/2000/svg', 'title');
  svgTitle.textContent = accessibleLabel;
  svg.appendChild(svgTitle);

  safeRows.forEach((row, index) => {
    const value = Math.max(0, Number(row[valueKey]) || 0);
    const y = top + index * rowHeight;
    const barWidth = (value / maxValue) * chartWidth;
    const label = String(row[labelKey] ?? '');
    const shownLabel = label.length > 26 ? `${label.slice(0, 24)}…` : label;

    const rowTitle = document.createElementNS('http://www.w3.org/2000/svg', 'title');
    rowTitle.textContent = `${label}: ${formatValue(value)}`;
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    group.appendChild(rowTitle);

    const labelNode = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    labelNode.setAttribute('x', String(left - 12));
    labelNode.setAttribute('y', String(y + rowHeight / 2 + 4));
    labelNode.setAttribute('text-anchor', 'end');
    labelNode.setAttribute('class', 'chart-label');
    labelNode.textContent = shownLabel;
    group.appendChild(labelNode);

    const track = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    track.setAttribute('x', String(left));
    track.setAttribute('y', String(y + 9));
    track.setAttribute('width', String(chartWidth));
    track.setAttribute('height', '14');
    track.setAttribute('rx', '7');
    track.setAttribute('class', 'chart-track');
    group.appendChild(track);

    const bar = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bar.setAttribute('x', String(left));
    bar.setAttribute('y', String(y + 9));
    bar.setAttribute('width', String(Math.max(0, barWidth)));
    bar.setAttribute('height', '14');
    bar.setAttribute('rx', '7');
    bar.setAttribute('class', `chart-bar chart-bar-${index % 5}`);
    group.appendChild(bar);

    const valueNode = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    valueNode.setAttribute('x', String(left + chartWidth + 10));
    valueNode.setAttribute('y', String(y + rowHeight / 2 + 4));
    valueNode.setAttribute('class', 'chart-value');
    valueNode.textContent = formatValue(value);
    group.appendChild(valueNode);
    svg.appendChild(group);
  });

  return svg;
}
