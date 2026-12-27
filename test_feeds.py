import copy, json, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
import collect as c

class Checks(unittest.TestCase):
    def setUp(self):
        self.db=json.loads(c.store.read_text())
    def test_all_sources(self):
        self.assertEqual(set(self.db['feeds']),set(c.bounds))
        for key,f in self.db['feeds'].items():
            c.validate(key,f['rows'],[])
            self.assertTrue(f['sources'])
    def test_suspect(self):
        for k in c.bounds:
            rows=self.db['feeds'][k]['rows']
            for x in [float('nan'),-1,1e9]:
                changed=copy.deepcopy(rows)
                changed[-1][1]=x
                with self.assertRaises(ValueError): c.validate(k,changed,rows)
            with self.assertRaises(ValueError):c.validate(k,rows[:-1],rows)
            with self.assertRaises(ValueError):c.validate(k,rows+[rows[-1]],rows)
    def test_404(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(c,'get',side_effect=OSError('404')),patch.object(c,'store',Path(tmp)/'file.json'):
            c.store.write_text(json.dumps(self.db));c.run()
            for k,f in json.loads(c.store.read_text())['feeds'].items():
                self.assertFalse(f['ok'])
                for name in ['checked','sources','rows']:
                    self.assertEqual(f[name],self.db['feeds'][k][name])
