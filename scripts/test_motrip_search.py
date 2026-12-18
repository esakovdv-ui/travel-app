"""Synthetic fixtures only. No API calls or Telegram messages."""
import datetime as dt
import importlib.util
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import motrip_search as api

spec = importlib.util.spec_from_file_location('monitor', Path(__file__).with_name('motrip-seo.py'))
monitor = importlib.util.module_from_spec(spec)
spec.loader.exec_module(monitor)
NOW = dt.datetime(2026, 12, 21, 10, tzinfo=dt.timezone(dt.timedelta(hours=3)))


class ReportTest(unittest.TestCase):
    def test_metrics(self):
        data = {'a': (5, 1, 2), 'b': (15, 2, 6)}
        self.assertEqual(api.metrics(data, list(data)), (20, 3, 15, 5))
        self.assertIsNone(api.metrics({'a': (0, 0, None)}, ['a'])[2])

    def test_history(self):
        today = NOW.date()
        data = {str(today-api.DAY*i): (100, 1 if i < 8 else 2, 4) for i in range(1, 15)}
        text, end = api.describe(data, today)
        self.assertEqual(end, today-api.DAY)
        self.assertIn('Клики 7 (-7)', text)
        self.assertIn('CTR 1.00% (-1.00 п. п.)', text)
        data.pop(str(end-api.DAY))
        self.assertIn('не хватает', api.describe(data, today)[0])
        self.assertIsNone(api.describe({}, today)[1])

    def test_yandex(self):
        sample = dict(text_indicator={'value': api.SITE+'research'},
                      statistics=[dict(field='IMPRESSIONS', date='2026-12-01', value=7),
                                  dict(field='CLICKS', date='2026-12-02', value=2)])
        self.assertEqual(api.y_rows([sample], ['2026-12-01']), {})
        self.assertEqual(api.y_rows([sample], ['2026-12-01','2026-12-02']), {'/research': (7, 2)})

    def test_failure_isolation(self):
        with patch.object(api, 'y_report', return_value='ok'), patch.object(api, 'g_report', side_effect=ValueError('hidden')):
            text, errors = api.report(NOW, [])
            self.assertIn('ok', text)
            self.assertNotIn('hidden', text)
            self.assertEqual(errors, ['Google'])

    def test_google(self):
        def fake(url, **kw):
            if url == api.GBASE:
                return dict(siteUrl=api.SITE,permissionLevel='siteRestrictedUser')
            if url.endswith('/sitemaps'):
                return {'sitemap': [dict(path=api.SITE+'sitemap.xml',errors='0')]}
            if url.endswith(':inspect'):
                return dict(inspectionResult=dict(indexStatusResult=dict(verdict='PASS')))
            return {}
        with patch.object(api, 'google', return_value={}), patch.object(api, 'fetch', side_effect=fake):
            text = api.g_report(NOW.date(), [api.SITE])
            self.assertIn('1 из 1', text)
            self.assertIn('Нет завершённых', text)

    def test_dedup(self):
        with tempfile.TemporaryDirectory() as d, patch.object(monitor, 'STATE', Path(d)), \
                patch.object(monitor, 'audit', return_value='OK'), \
                patch.object(api, 'report', return_value=('report', [])), \
                patch.object(monitor, 'send', return_value=42) as send:
            monitor.run('weekly', NOW.replace(hour=9))
            monitor.run('weekly', NOW+api.DAY)
            send.assert_not_called()
            monitor.run('weekly', NOW)
            monitor.run('weekly', NOW)
            send.assert_called_once()


if __name__ == '__main__':
    unittest.main()
