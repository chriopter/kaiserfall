// clock.js -- a worker that only beats: the film's clock while the window is out of sight (film.js, watchful())
setInterval(() => postMessage(0), 200);
