/** goldene-gans-913 -> Goldene Gans (the server's words need no umlauts) */
export const roomTitle = id => id.replace(/-\d+$/,'').split('-').map(w => w[0].toUpperCase()+w.slice(1)).join(' ');
