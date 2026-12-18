# Importing employees in bulk

Company Admins and HR users can create many employee records at once from a
spreadsheet instead of adding employees one by one.

## Before you start

- You need the **Company Admin** or **HR** role. Managers and employees do not
  see the import option.
- Departments referenced in the file must already exist in **Departments**.
- Managers referenced in the file must either already exist in the directory or
  be included as another row of the same file.

## Step-by-step

1. Open **People → Employee directory** and click **Import employees**.
2. Download a template: **Excel template (.xlsx)** (recommended; includes an
   Instructions sheet and your department names) or **CSV template (.csv)**.
3. Fill one employee per row. Keep the header row unchanged. Delete the example
   row in the CSV template.

   | Column                | Required | Notes                                                               |
   | --------------------- | -------- | ------------------------------------------------------------------- |
   | Employee Code         | Yes      | Unique within your company. Used to reference managers.             |
   | First Name            | Yes      |                                                                     |
   | Last Name             | Yes      |                                                                     |
   | Email                 | Yes      | Must be a valid address and unique within your company.             |
   | Phone                 | No       |                                                                     |
   | Department            | No       | Must match an existing department name (case does not matter).      |
   | Designation           | No       | Job title.                                                          |
   | Manager Employee Code | No       | Code of an existing employee or of another row in this file.        |
   | Joining Date          | Yes      | `YYYY-MM-DD`, for example `2025-01-15`. Excel date cells also work. |

4. Drag the completed file onto the upload area (or click **browse**) and press
   **Validate and preview**. Accepted formats: `.csv`, `.xlsx`, `.xls`; default
   limits are 2 MB and 1000 rows per file.
5. Review the preview:
   - The summary shows how many rows are **valid**, **invalid**, or **duplicates**.
   - Use the filter tabs to focus on problem rows. Each row lists its issues, for
     example an unknown department, a repeated employee code, an invalid date,
     a manager that cannot be found, or a circular reporting line.
   - Columns that are not part of the template are ignored and listed above the
     table.
   - Press **Download error report** to get a CSV of the problem rows to fix.
6. Choose the import options:
   - **Import all rows** (default): nothing is imported unless every row is
     valid.
   - **Import valid rows only**: rows with problems are skipped and the rest are
     imported together. A row whose manager row is skipped is also skipped.
   - **Also create login accounts**: each imported employee receives an
     activation e-mail through WorkMark's normal account setup. No passwords are
     created or shown. Rows whose e-mail already has a login account are flagged
     with a warning.
7. Press **Import N employee(s)** and confirm. WorkMark re-checks every row at
   that moment; if anything changed since the preview (for example a colleague
   created one of the employees manually), the import is rejected and nothing is
   saved. Fix the file and upload it again.
8. The result page shows how many records were created or skipped and lists any
   rows that were not imported, with a downloadable error report. **Open
   employee directory** shows the new employees immediately.

## Rules worth knowing

- Imports never update or overwrite existing employees; matching codes or
  e-mails are reported as duplicates.
- Spreadsheet formulas are not accepted; type plain values. Values starting with
  `=`, `+`, `-`, or `@` are rejected (a leading `+` is allowed in phone numbers).
- A preview is kept for 24 hours; after that upload the file again.
- Confirming the same import twice does not create duplicates.
- Every import is recorded (who, when, file name, counts) for audit purposes.
