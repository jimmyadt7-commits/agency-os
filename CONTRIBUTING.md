# Contributing / Cómo colaborar

Issues and pull requests are welcome in English or Spanish. Se aceptan reportes y cambios en español o inglés.

1. Reproduce the problem with fictional data. Usá datos ficticios, por ejemplo `demo@example.org`.
2. Include the Python version, the smallest CSV that reproduces the issue, and expected versus actual flags. Indicá la versión de Python, el CSV mínimo y las alertas esperadas y obtenidas.
3. For a code change, add a regression case in `leadcheck/test_check.py` and run the suite from the repository root. Para cambios de código, agregá una prueba y ejecutá desde la raíz del proyecto.

```sh
python3 -m unittest discover -s leadcheck -v
```

Keep the checker offline. Do not include client exports, tokens, or screenshots with personal data. For sensitive reports, use the contact email on the [website](index.html) and omit private records.

Mantené la revisión sin conexión. No subás listas reales, credenciales ni capturas con información personal. Para reportes sensibles usá el correo del [sitio](index.html) y omití los datos privados.
