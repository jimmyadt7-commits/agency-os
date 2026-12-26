# Agency OS · LeadCheck

Review a contact list before importing it into a CRM. LeadCheck flags repeated email addresses and phone numbers in a CSV file. It runs offline and prints record numbers so you can investigate matches without copying contact details into a report.

**[Español](#guía-en-español)** · [Sample CSV](leadcheck/example.csv) · [Source](leadcheck/check.py) · [Contributing](CONTRIBUTING.md)

## Try it locally

Use Python 3.10+ with the standard library. From the repository root, run

```sh
python3 leadcheck/check.py leadcheck/example.csv
```

On Windows, replace `python3` with `py -3`. The sample contains four fictional records.

| Record | Result | What to check |
| --- | --- | --- |
| 3 | `"matches": {"email": 1, "phone": 2}` | The email matches record 1 and the phone matches record 2. Check for a shared number or a copy error before merging anything. |
| 4 | `"no_usable_contact": true` | Neither field can be used for comparison. Check the source file. |

The JSON report counts nonempty data records from 1, excluding the header. Each match points to the first occurrence of that value. A successful run exits with 0 even when flags are present. Invalid input exits with 2.

## Guía en español

Para revisar prospectos sin subir tu base de datos a otro servicio, descargá el repositorio y ejecutá el comando anterior. Luego sustituí `leadcheck/example.csv` por la ruta de tu archivo, guardado fuera del repositorio.

En el ejemplo, el contacto 3 comparte correo con el 1 y teléfono con el 2. Al contacto 4 le faltan datos útiles. La numeración empieza en 1 después del encabezado y omite líneas vacías. Revisá las coincidencias a mano. La herramienta conserva el archivo original y no envía mensajes.

## CSV format / Formato

Use UTF-8 and commas. Usá UTF-8 y comas. Include one or both fields / Incluí uno o ambos campos.

| Field / Campo | Accepted headers / Encabezados | Comparison / Comparación |
| --- | --- | --- |
| Email | `email`, `correo` | Ignores case and surrounding spaces / Ignora mayúsculas y espacios externos |
| Phone | `phone`, `telefono`, `teléfono` | Eight digits assume Guatemala (+502) / Ocho dígitos se interpretan como números de Guatemala |

Use the international + prefix for other countries. Para otros países usá el prefijo internacional con +. Keep phone numbers as text to preserve leading zeros. Additional columns are ignored. A match is a review prompt only. The tool cannot verify ownership or deliverability.

## Scope and next steps

This repository also hosts the [Agency OS website](index.html) and [privacy notice](privacidad.html). The internal CRM and email automation are separate from this utility.

Planned improvements include semicolon-delimited CSV support and configurable country defaults. If your export fails, share a fictional example using the [contribution guide](CONTRIBUTING.md).
