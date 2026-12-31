// Public portfolio adapter: deliberately has no SDK loader, tools or network path.
// The development integration and its evidence remain outside this release.
export function setupTensorPass() {
  document.querySelector('#ai-region').dataset.state = 'disabled';
  return 'disabled';
}
