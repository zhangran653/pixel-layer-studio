// Keep published bookmarks usable, including when opened directly from disk.
const destination = new URL('index.html',location.href);
const options = new URLSearchParams(location.search);
options.delete('looks');
options.set('view',document.body.dataset.view);
destination.hash = options.toString();
location.replace(destination.href);
