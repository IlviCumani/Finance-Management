# Contributing

First off, thank you for considering contributing to this project! 🎉

Contributions of all kinds are welcome, including bug reports, feature requests, documentation improvements, and code contributions.

## Before You Start

Please take a moment to:

* Read the project documentation.
* Search existing issues before creating a new one.
* Review open pull requests to avoid duplicate work.
* Follow the project's Code of Conduct.

## Reporting Bugs

If you discover a bug, please create an issue and include:

* A clear description of the problem.
* Steps to reproduce the issue.
* Expected behavior.
* Actual behavior.
* Screenshots or logs if applicable.
* Environment details (browser, operating system, device, etc.).

## Suggesting Features

Feature requests are welcome.

When submitting a feature request, please include:

* A clear description of the feature.
* The problem it solves.
* Any alternative solutions you considered.
* Mockups or examples if relevant.

## Development Setup

1. Fork the repository.
2. Clone your fork locally.
3. Install dependencies:

```bash
npm install
```

4. Configure the environment variables and the Supabase database. See [Getting Started](README.md#-getting-started) in the README.
5. Start the development server:

```bash
npm run dev
```

## Pull Request Process

1. Create a new branch from `develop` for your changes.
2. Keep pull requests focused on a single feature or fix.
3. Write clear commit messages.
4. Ensure your code follows the project's coding standards.
5. Test your changes and run `npm run quality` before submitting. CI does not run on pull requests into `develop`.
6. Update the matching file in `docs/` when behavior changes.
7. Open the pull request into `develop`. Pull requests into `main` are accepted only from `develop`.

## Code Style

Please follow the existing code style and project structure.

General guidelines:

* Write clean and maintainable code.
* Prefer reusable components and utilities.
* Use descriptive variable and function names.
* Avoid unnecessary complexity.
* Keep files organized and consistent with the existing architecture.

## Documentation

Documentation improvements are always appreciated.

If you add new functionality, please update the relevant documentation when appropriate.

## Questions

If you have questions about the project, feel free to open an issue or contact the maintainer through GitHub.

## Thank You

Your contributions help improve the project and are greatly appreciated.
