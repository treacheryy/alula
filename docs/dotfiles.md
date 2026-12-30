# Sharing your setup

Your setup is a folder of text files, so it goes wherever your dotfiles go.

## Putting it on GitHub

```powershell
cd $env:APPDATA\Alula
Set-Content .gitignore alula.log, alula.d.ts, jsconfig.json
git init -b main
git add .
git commit -m "Alula setup"
gh repo create alula-config --public --source . --push
```

The last line needs the [GitHub CLI](https://cli.github.com). Look through `config.js` first, in case there is something in a snippet or a path you'd rather keep.

## Using someone else's

Install Alula and start it once. Then paste this into PowerShell, with their name in place of `someone`:

```powershell
irm https://github.com/someone/alula-config/archive/refs/heads/main.zip -OutFile "$env:TEMP\alula-config.zip"; Expand-Archive "$env:TEMP\alula-config.zip" "$env:TEMP\alula-config" -Force; copy "$env:TEMP\alula-config\*\*" "$env:APPDATA\Alula" -Recurse -Force
```

It needs neither git nor an account, and Alula applies it at once. A `config.js` you already have is overwritten, so keep a copy if you want it back.

Plugins can run programs and read your files. Read them before you copy them from someone you don't know.

## One file

A look or a plugin is often a single file. Send it, and the other person drops it into `%APPDATA%\Alula\plugins`.
