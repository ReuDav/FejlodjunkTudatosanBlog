---
title: A blog without a database that still updates instantly
description: How an uploaded markdown file becomes a readable post within seconds.
date: 2026-11-24
updated: 2026-12-01
tags: [markdown, architecture, admin]
lang: en
slug: markdown-pipeline
---

# A blog without a database that still updates instantly

For a personal blog, a database is often more trouble than it is worth: migrations, relations,
backups. Yet a single author does not need a relational model: a folder full of markdown files is
enough.

## The pipeline

Uploading takes four steps, and all of them happen on the server:

1. The admin form sends a `.md` or `.txt` file.
2. The server reads the frontmatter (title, date, tags, language, slug).
3. The file is stored as `slug.language.md` inside `content/posts`.
4. On the next request the blog reads the fresh list straight from disk.

There is no cache to clear, because nothing is allowed to go stale. The list is built from the
filesystem on every load, which at this size (a few hundred posts) is more than fast enough.

```ts
const files = await fs.readdir(POSTS_DIR, { withFileTypes: true });
const posts = await Promise.all(files.map((file) => readPost(file.name)));
```

## Things to watch

- **Write access.** The process must be able to write to the content folder. In a container that
  means a volume, not the built image.
- **Atomic writes.** `rename` is atomic, so a half-written file never appears in the list.
- **Backups.** Without one, the folder is the only copy. A cron job and `rsync` go a long way.

> The simplest thing that works usually keeps working the longest.
