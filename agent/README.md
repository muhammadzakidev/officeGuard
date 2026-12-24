# OfficeGuard Windows Agent

## Run in development
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python agent.py
```

## Build single `.exe`
```powershell
pyinstaller --onefile --noconsole --name OfficeGuardAgent agent.py
```
Note: Before selling to external companies, sign `dist/OfficeGuardAgent.exe` with an EV/Code-Signing certificate (PRD 4.3).
