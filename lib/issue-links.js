// Point homepage issue-center links at this computer's 8081 control service.
(function () {
  const targets = [
    ['#issue-center-link', '/issues.html'],
    ['#issue-report-link', '/report.html']
  ];
  const base = new URL(window.location.href);
  base.port = '8081';
  base.search = '';
  base.hash = '';
  for (const [selector, path] of targets) {
    const node = document.querySelector(selector);
    if (!node) continue;
    base.pathname = path;
    node.href = base.href;
  }
})();
