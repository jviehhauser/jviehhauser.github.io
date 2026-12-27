// The start page is English. A browser set to German goes on to the German one, unless the visitor
// came here for the English one ("#en"). Nothing is stored and nobody is told.
if (location.hash !== '#en' && /^de\b/i.test(navigator.language || '')) location.replace('de/');
