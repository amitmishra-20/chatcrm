#!/usr/bin/env python3
"""
Install Git pre-commit hook to automatically keep `docs/*.md` in sync with code updates.
"""
import os
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
GIT_HOOKS_DIR = ROOT_DIR / ".git" / "hooks"

PRE_COMMIT_SCRIPT = """#!/bin/sh
# ChatCRM auto-sync documentation pre-commit hook
echo "🔄 Checking and auto-synchronizing ChatCRM documentation in docs/..."
python scripts/sync_docs.py

# Stage any updated documentation files in docs/
git add docs/
echo "✅ Documentation synchronized and staged."
exit 0
"""

def install_hook():
    if not (ROOT_DIR / ".git").exists():
        print("⚠️ .git directory not found. Skipping git hook installation.")
        return

    GIT_HOOKS_DIR.mkdir(parents=True, exist_ok=True)
    hook_path = GIT_HOOKS_DIR / "pre-commit"
    with open(hook_path, "w", encoding="utf-8", newline="\n") as f:
        f.write(PRE_COMMIT_SCRIPT)
    
    # Make executable on Unix-like environments if possible
    try:
        os.chmod(hook_path, 0o755)
    except Exception:
        pass

    print(f"✅ Git pre-commit hook successfully installed at: {hook_path}")

if __name__ == "__main__":
    install_hook()
