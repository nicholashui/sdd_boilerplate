# Installation

## Requirements

- Node.js 20 or newer
- Git
- Network access for source download
- Long-path capable Git on Windows; the downloader enables `core.longpaths=true` per command

## Setup

```bash
npm run doctor
npm run framework:check
npm run sync
npm run hooks:install
```

There are no runtime npm dependencies. `npm run bootstrap` downloads all enabled upstream repositories and can take significant disk space and network time.