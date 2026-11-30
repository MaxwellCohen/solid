---
"solid-js": minor
"@solidjs/web": minor
---

`renderToStream` writes each streamed `<Loading>` boundary as a declarative-patching range (`<?start name>`…`<?end>`) and its content as a `<template for>`. A browser that supports declarative partial updates shows streamed content, `<Reveal>` order and `<Errored>` outcomes included, with JavaScript off; every other browser swaps it in with the inline runtime as before. The runtime that takes over the swaps always reaches the parser ahead of the first `<template for>`, and an `<Errored>` draws its outcome into a failed boundary's range only when that range is all of its content. A fragment a `<Reveal>` group holds is now written when the group releases it, not as soon as its data arrives. The inline runtime sends its optional parts only when the page needs them: the stylesheet and `<Reveal>` gate with the first gated fragment or group, the SVG/MathML reparse once the page has written `<svg>` or `<math>`, and node-list upkeep once a swap can change a list hydration holds.
