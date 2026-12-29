"""Unit tests of the validator helpers (non-regression for the counter-audit of 29 Dec 2026).

Run: python -W error -m unittest discover -s scripts/tests
"""
import importlib.util
import pathlib
import unittest
import warnings

import numpy as np

root = pathlib.Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('validate_science', root / 'scripts' / 'validate-science.py')
vs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(vs)


class Compare(unittest.TestCase):
    def test_complex_imaginary_part_is_compared(self):
        a = np.array([1 + 1j, 2 - 1j])
        with self.assertRaises(AssertionError):
            vs.compare('t', a, a + 1e-4j, 1e-9, 0, 'L2', 'complex')

    def test_complex_equal_passes_without_warning(self):
        a = np.array([1 + 1j, 2 - 1j])
        with warnings.catch_warnings():
            warnings.simplefilter('error')
            vs.compare('t', a, a.copy(), 1e-12, 0, 'L2', 'complex')

    def test_real_vs_complex_with_imaginary_part_fails(self):
        with self.assertRaises(AssertionError):
            vs.compare('t', np.array([1.0, 2.0]), np.array([1.0, 2.0 + 1e-3j]), 1e-9, 0, 'L2', 'mixed')

    def test_empty_comparison_fails(self):
        # np.allclose([], []) is True: an empty output must not pass.
        with self.assertRaises(AssertionError):
            vs.compare('t', np.array([]), np.array([]), 1, 1, 'L2', 'empty')

    def test_shape_mismatch_fails(self):
        with self.assertRaises(AssertionError):
            vs.compare('t', np.zeros(3), np.zeros(4), 1, 1, 'L2', 'shape')

    def test_real_within_tolerance_passes(self):
        vs.compare('t', np.array([1.0]), np.array([1.0 + 1e-10]), 1e-9, 0, 'L2', 'real')


class StrictZip(unittest.TestCase):
    def test_validators_use_strict_zip_on_result_lists(self):
        for name in ('validate-workbench.py', 'validate-advanced.py'):
            src = (root / 'scripts' / name).read_text()
            self.assertIn('strict=True', src, name)

    def test_workbench_checks_shape_before_allclose(self):
        # np.allclose broadcasts: a 1-sample output would match a constant reference of any length.
        src = (root / 'scripts' / 'validate-workbench.py').read_text()
        self.assertIn('a.shape==b.shape and a.size>0', src)


if __name__ == '__main__':
    unittest.main()
