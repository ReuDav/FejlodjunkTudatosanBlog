---
title: Why SvelteKit?
description: A framework that only sends the browser what the page actually needs.
date: 2026-11-30
updated: 2026-12-01
tags: [sveltekit, architecture]
lang: en
slug: why-sveltekit
---

# Why SvelteKit?

When I started with frontend years ago, most of my time went into convincing the framework to do
what I wanted. With SvelteKit that part disappeared: the defaults are close to how a website should
behave.

## The three things that matter

1. **HTML comes first.** The server renders the page, JavaScript arrives afterwards. Slow network,
   still readable content.
2. **Less state.** Load functions run on the server, so the data is where it is needed. I do not
   have to build client-side fetching just to show a list.
3. **The language lives in one place.** Routes, forms and data loading share the same filesystem,
   so code does not get scattered across two worlds.

## What about i18n?

This site reads in two languages. The choice is stored in a cookie that a server hook reads, so
rendering starts in the right language, so there is no flash.

```ts
export const handle: Handle = async ({ event, resolve }) => {
  const stored = event.cookies.get(LOCALE_COOKIE);
  event.locals.locale = isLocale(stored) ? stored : DEFAULT_LOCALE;
  return resolve(event, {
    transformPageChunk: ({ html }) => html.replace('%lang%', event.locals.locale)
  });
};
```

> Good internationalisation is not translation, it is structure: the same sentence, in the same
> place.

## What I would do differently

I solved translation with keys from the start, and that held up. What is missing is a simple
overview of which post has a pair in the other language. The admin view shows it now, but a hint on
the public page would help too.
