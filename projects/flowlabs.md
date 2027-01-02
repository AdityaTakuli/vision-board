# FlowLabs

One app for SQL, Excel, BI and machine learning: bring data, query it, shape it in a sheet, chart it on a dashboard, and train and export a model, all in one place, on Windows, macOS, Linux and in the browser.

Link: https://github.com/AdityaTakuli/FlowLabs  
Version: 0.5.15  
Site: https://adityatakuli.github.io/FlowLabs/

## Built

### Unreleased · 2 Jan 2027 · Excel's forecasting functions
- FORECAST.ETS functions — Forecast future values from dated data, with confidence range, repeating-pattern length and model statistics.

### 0.5.15 · 30 Dec 2026 · Data tables, scenarios, Evaluate formula, error checking, Go To Special
- Data tables (What-If) — One or two inputs; stay live; kept in Excel files.
- Scenario Manager — Show a scenario or make a summary sheet.
- Evaluate formula — Step through a formula, and into the cells it reads.
- Error checking — Green corner marks with one-click fixes.
- Go To Special — Blanks, constants, formulas, precedents, visible cells and more.

### 0.5.14 · 30 Dec 2026 · Format Painter, Subtotal, auditing, Protect sheet
- Format Painter
- Subtotal — Builds the outline for you.
- Trace precedents and dependents, Watch Window
- Protect sheet — Excel's password hash, so protected files open in Excel and LibreOffice.

### 0.5.13 · 29 Dec 2026 · Pictures, grouped rows, Goal Seek
- Pictures — Paste or insert; kept in Excel files.
- Group rows and columns — Outline levels, collapse and expand.
- Goal Seek

### 0.5.12 · 29 Dec 2026 · Sparklines and slicers
- Sparklines — Line, column and win/loss; kept in Excel files.
- Slicers — On tables and PivotTables; table slicers kept in Excel files.

### 0.5.11 · 28 Dec 2026 · One-command update, torch.export
- One-command update — `flowlabs update`; the installers detect and update an installed copy.
- Image export with torch.export — model.pt2, after PyTorch dropped torch.jit.

### 0.5.10 · 28 Dec 2026 · Charts in Excel files
- Charts in Excel files, both ways — Excel's charts open as charts; ours open in Excel and LibreOffice.

### 0.5.9 · 28 Dec 2026 · Calculated fields, share as HTML, formats, reference lines
- Calculated fields — Our own formula language, compiled to SQL.
- Share a dashboard as one HTML file — Opens offline; no queries or table names inside.
- Number formats — Number, percent or currency, with decimals.
- Reference lines — Average, median, min, max or a value.
- New F logo

### 0.5.8 · 28 Dec 2026 · BI builder and dashboards
- BI builder — Drag fields onto shelves; one DuckDB query per chart.
- Dashboards — 12-column grid, dashboard filters, click a mark to filter the others, notes, print.
- Charts on database connections — Read-only extracts with Refresh.
- Explore tab in projects — Build a chart from the project's data and add it to a dashboard.
- AI builds dashboards — Add, change or remove charts from the AI panel, with Undo.

### 0.5.7 · 22 Nov 2026 · Excel and cloud data, AI providers, AI panel
- Excel sheet picker and header row — Header row detected automatically.
- Cloud storage browser — S3, Azure and GCS folders.
- Download datasets — CSV, Excel or Parquet.
- Ask AI with many providers — Groq, Gemini, OpenAI, Claude, GitHub Models, local gateways, custom.
- AI panel — Chat on the right, edits on the left: SQL, cells and projects, each with Undo.
- Minimal Home page — Start and Recent; samples and datasets one click away.

### 0.5.6 · 4 Nov 2026 · Sheets: our own Excel
- Sheets: own Excel-style engine — Clean-room, from the public file format and function docs.
- About 400 Excel functions — Dynamic arrays and spills, names, circular-reference handling.
- Open and save .xlsx and .csv — Our own OOXML reader and writer.
- Sort, filter, tables, PivotTables, rules, validation, flash fill
- Sheets in projects — Analyze → Sheet; save a sheet as a dataset and train on it.

### 0.5.5 · 21 Oct 2026 · Project SQL uses the full query workbench
- Project SQL uses the full query workbench — Run under cursor, Run all, Stop, history, explain.

### 0.5.4 · 21 Oct 2026 · Backup and restore, table designer, ER diagram
- Back up and restore — Built-in dump, pg_dump and mysqldump; restore reads their files.
- Table designer
- ER diagram

### 0.5.3 · 20 Oct 2026 · Databases page and 14 data sources
- Databases page — pgAdmin / MySQL Workbench-style: browse schemas, tables, views and functions.
- Query workbench — Sessions per tab, transactions, cancel, paging, query plans, export.
- Edit rows and import datasets as tables
- Server activity and users
- SSL and SSH tunnels — Host-key fingerprints are checked.
- 14 data sources — Postgres, MySQL, SQL Server, Oracle, SQLite, DuckDB, Snowflake, BigQuery, Redshift, Databricks, S3, Azure, GCS, URL. Drivers install on demand.
- Secrets in the OS keychain — Passwords and keys never sit in plain files.

### 0.5.2 · 20 Oct 2026 · Design pass: contrast, appearance, one-command installers
- Contrast and appearance pass — 4.5:1 text contrast; Match system, Light and Dark.
- One-command installers — install.sh and install.ps1, with retries.
- SQL scripts run like MySQL Workbench — DELIMITER, triggers and procedures; USE on read-only connections.

### 0.5.1 · 18 Oct 2026 · Calmer side menu; dialogs and updates fixed
- Updates wait until the files are ready — No announcement before the release's files are uploaded.

### 0.5.0 · 18 Oct 2026 · Analyze step with SQL and Ask AI, Charts step
- Analyze step in every project — The whole dataset as a grid, plus SQL on the table `data`.
- Ask AI: plain English to SQL — Only table and column names and a few category values are sent, never rows.
- Charts step — Expand any chart, or open it in a window of its own.

### 0.4.1 · 18 Oct 2026 · A user guide inside the app
- User guide inside the app — Every page explained; step and model reference generated from the app.

### 0.4.0 · 18 Oct 2026 · SQL page, updates inside the app, a new look
- SQL over datasets — DuckDB, with joins and window functions, on copies of your data.
- Connect existing databases — PostgreSQL, MySQL/MariaDB, SQLite, DuckDB files, any SQLAlchemy URL. Read-only unless allowed.
- Updates inside the app — Checked against SHA-256 checksums; can be turned off.
- Apple-clean look and pitch-black dark theme — Animated charts: score ring, dot histograms, density curves, box plots.

### 0.3.0 · 17 Oct 2026 · No-code ML studio: train, compare and export models
- No-code pipeline — Dataset → clean → split → training rows → transform → models → evaluate → export.
- Train several models side by side — Compared on rows they never saw; the best one is marked.
- Image projects — Bring a folder of images and train deep-learning models.
- Edit any step as Python — Settings | Python view; Edit as code turns a step into a code step.
- Predict and export as Python — The exported code runs anywhere, code steps included.
- Desktop apps for Windows, macOS and Linux — .exe installer, .dmg (Apple silicon and Intel), .deb and .tar.gz.
- Browser version — Runs in the browser with Pyodide; connect an engine to use the PC's GPU.

## Left

### ML studio
- [ ] Clustering and other tasks without a target — Listed as "not yet" in the README.
- [ ] Text and sequence models
- [ ] ONNX export of table pipelines

### Sheets (Excel)
- [ ] Macros: record steps and replay them — FlowLabs never runs VBA; this would be our own.
- [ ] Alt KeyTips — Reach every menu command from the keyboard.
- [ ] Excel files: keep PivotTables, their slicers and timelines — Today a PivotTable from Excel comes in as plain cells.
- [ ] Excel files: shapes and text boxes

### Desktop, web & updates
- [ ] Code-signed desktop builds — macOS notarisation and Windows signing, so the first-open warnings go away.
- [ ] Tidy the v0.5.12 draft release on GitHub — Still a draft after its macOS build flaked; 0.5.13 replaced it.

## Testing needed

- [ ] Check our files in real Microsoft Excel — So far checked with LibreOffice, openpyxl, XlsxWriter and excelize.
- [ ] Compare FORECAST.ETS results with real Microsoft Excel
- [ ] Live test against an S3-compatible store — Azure is tested live (Azurite); S3 is not yet.
- [ ] Browser-check reference lines on scatter plots — Built in 0.5.9, not yet checked in a browser.

## Suggestions

- Solver — Change several cells to reach a goal, under constraints. Next step after Goal Seek and data tables. (Claude)
- Forecast sheet — Turn a date column and its values into a forecast with a chart. (Claude)
- Several people editing one workbook (Claude)
- Maps — Charts on a map for places and regions. (Claude)
- Scheduled refresh of database charts (Claude)
- Time-series forecasting projects (Claude)

## Notes

- Targets: Windows, macOS, Linux and the browser. Android is not for now.
- Sheets is our own clean-room Excel, built from the public file format and function docs. It never runs VBA.
- Releases use patch versions (0.5.x). Each one is a bundle of features, tested, reviewed and checked in a browser before it ships.
