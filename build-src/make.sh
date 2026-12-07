#!/bin/sh
set -e
cd /home/claude/work
python3 simplify2.py
python3 simplify3.py
[ -f simplify4.py ] && python3 simplify4.py
python3 build_app.py >/dev/null
