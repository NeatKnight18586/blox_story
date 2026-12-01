"""Camera v2 (format 8): assemble.shake_times / shake_chain / final_graph(shake=…): impact rows get a 0.25 s decaying 2D shake (≤ 12 px at 1080 wide);
older specs never shake (byte-identical graph)."""
import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', 'scripts', 'v2'))
import assemble as A

SPEC8 = {'format': 8, 'fps': 60, 'shots': [{'at': 0, 'impact': 6.3}, {'at': 7.2, 'impacts': [1, 2.5]}, {'at': 10}]}

class Shake(unittest.TestCase):
    def test_times(self):
        self.assertEqual(A.shake_times(SPEC8), [6.3, 8.2, 9.7])
    def test_old_specs_never_shake(self):
        self.assertEqual(A.shake_times({**SPEC8, 'format': 7}), []); self.assertEqual(A.shake_times({'shots': [{'at': 0, 'impact': 1}]}), [])
    def test_chain(self):
        c = A.shake_chain([6.3], 1080)
        self.assertIn("between(t,6.3000,6.5500)", c); self.assertIn('12.000*exp(-12*(t-6.3000))', c); self.assertIn('8.400*exp', c)
        self.assertIn('16.000*exp', A.shake_chain([1], 1440))   # 12 px at 1080 = 16 px at the 1440 master
    def test_graph(self):
        g, _ = A.final_graph((1440, 2560), None, 0, shake=[2.0]); self.assertIn('overlay=x=', g)
        self.assertEqual(A.final_graph((1440, 2560), None, 0)[0], A.final_graph((1440, 2560), None, 0, shake=())[0])

if __name__ == '__main__': unittest.main()
