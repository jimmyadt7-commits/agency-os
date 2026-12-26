import io
import json
from pathlib import Path
import subprocess
import sys
import unittest

from check import review


class CheckTest(unittest.TestCase):
    def test_example_cli(self):
        root = Path(__file__).parent
        output = subprocess.check_output([sys.executable, root / "check.py",
                                          root / "example.csv"])
        self.assertEqual(json.loads(output), {"records": 4, "flags": [
            {"record": 3, "matches": {"email": 1, "phone": 2}},
            {"record": 4, "no_usable_contact": True}]})

    def test_quoted_and_blank_lines(self):
        rows = 'name,email\n"A,B",a@example.org\n\nC, A@example.org \nD,a@example.org'
        self.assertEqual(review(io.StringIO(rows))["flags"], [
            {"record": n, "matches": {"email": 1}} for n in (2, 3)])

    def test_phone_country_codes(self):
        rows = 'phone\n00000001\n+50300000001\n50200000001'
        self.assertEqual(review(io.StringIO(rows))["flags"],
                         [{"record": 3, "matches": {"phone": 1}}])

    def test_malformed(self):
        for data in ("", "name", "email,correo", "phone\n1,2"):
            with self.subTest(data=data), self.assertRaises(ValueError):
                review(io.StringIO(data))

    def test_invalid_values_never_match(self):
        result = review(io.StringIO("email,phone\nx,12\nx,12"))
        self.assertEqual(result["flags"], [
            {"record": n, "no_usable_contact": True} for n in (1, 2)])
