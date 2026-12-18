import os, sys, json, unittest, tempfile
from pathlib import Path
from unittest.mock import patch
from datetime import date
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE),str(HERE.parent)]
import update, metrics, cloud_search as cloud


class DashboardTests(unittest.TestCase):
    def test_injection(self):
        value = {'q':'</script><img src=x>'}
        s = update.insert('hello/*motrip-data*/{}/*end-data*/',value)
        self.assertNotIn('<',s)
        self.assertEqual(value,update.unpack(s)[1])
        with self.assertRaises(ValueError):
            update.insert('other dashboard',value)

    def test_positions(self):
        dates = ['2026-12-01','2026-12-02']
        stats = [dict(date=d,field=f,value=v) for d,n,p in zip(dates,[50,150],[2,10])
                 for f,v in [('IMPRESSIONS',n),('POSITION',p)]]
        row = dict(text_indicator={'value':'туры'},statistics=stats)
        self.assertEqual(metrics.weighted_queries([row],dates),[['туры',8,200]])
        stats.pop()
        self.assertFalse(metrics.weighted_queries([row],dates))

    def test_missing_days(self):
        r = metrics.series({'2026-12-12':[5,0]},lambda dates:[])
        self.assertIsNone(r['values'][-2])
        self.assertEqual(r['values'][-1],[5,0])

    def test_budget(self):
        with tempfile.TemporaryDirectory() as folder:
            p = Path(folder)
            d = date(2026,12,18)
            attempts = [cloud.reserve(p,d,'gen/search',i) for i in range(25)]
            self.assertEqual(sum(attempts),19)
            self.assertFalse(cloud.reserve(p,d,'gen/search',0))
            self.assertTrue(cloud.reserve(p,date(2027,1,1),'gen/search',0))

    def test_disabled(self):
        with tempfile.TemporaryDirectory() as folder,patch.object(cloud.requests,'post') as call:
            p=Path(folder)
            cloud.measure(p,p/'disabled',{},date(2026,12,18))
            call.assert_not_called()

    def test_geo(self):
        with tempfile.TemporaryDirectory() as folder,patch.object(cloud.requests,'post') as call,patch.object(cloud.time,'sleep'):
            p = Path(folder)
            cfg = p/'test.json'
            cfg.write_text(json.dumps(dict(enabled=True,key='test',folder='test')))
            call.return_value.json.return_value = dict(totalCount='20',message=dict(content='test'),
                    sources=[dict(used=True,url='https://motrip.ru/research')])
            data = json.loads((HERE/'samples.json').read_text())
            cloud.measure(p,cfg,data,date(2026,12,18))
            self.assertEqual(call.call_count,13)
            self.assertTrue(data['geo']['rows'][0][1])
            self.assertEqual(data['demand']['rows'][0][1],20)

if __name__=='__main__':
    unittest.main()
