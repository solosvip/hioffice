"""查许可.sh 的规则：写给用户看的用途、签名里的许可，少哪样都不放行，说得出少的是哪样。签的是临时做的小应用，不碰装着的那个。"""
import plistlib
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

查 = Path(__file__).resolve().parent.parent / '查许可.sh'


@unittest.skipUnless(sys.platform == 'darwin', '签名只有 Mac 上做得了')
class 查许可(unittest.TestCase):
    def 做(self, 用途, 许可):
        夹 = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, 夹, True)
        应用 = 夹 / '小应用.app'
        (应用 / 'Contents' / 'MacOS').mkdir(parents=True)
        shutil.copy('/usr/bin/true', 应用 / 'Contents' / 'MacOS' / 'x')
        书 = {'CFBundleIdentifier': 'local.x', 'CFBundleExecutable': 'x', 'CFBundlePackageType': 'APPL', **用途}
        (应用 / 'Contents' / 'Info.plist').write_bytes(plistlib.dumps(书))
        (夹 / '许可.plist').write_bytes(plistlib.dumps(许可))
        subprocess.run(['codesign', '--force', '--options', 'runtime', '--entitlements', 夹 / '许可.plist', '--sign', '-', 应用], check=True, capture_output=True)
        果 = subprocess.run(['zsh', 查, 应用], capture_output=True, encoding='utf-8')
        return 果.returncode, 果.stderr

    def test_两样都在才放行(self):
        用途, 许可 = {'NSAppleEventsUsageDescription': '去看'}, {'com.apple.security.automation.apple-events': True}
        self.assertEqual(self.做(用途, 许可), (0, ''))
        for 少, 说 in (((用途, {}), 'com.apple.security.automation.apple-events'), (({}, 许可), 'NSAppleEventsUsageDescription')):
            码, 话 = self.做(*少)
            self.assertEqual(码, 1)
            self.assertIn(说, 话)


if __name__ == '__main__':
    unittest.main()
