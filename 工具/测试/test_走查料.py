"""走查要的浏览器和字体存成一包（工具/备走查料.sh）：备料的法子变了，包的名字没跟着换，GitHub 会一直拿旧的那包来用，谁也看不出来——所以在这儿核对。"""
import hashlib
import re
import unittest
from pathlib import Path

根 = Path(__file__).resolve().parents[2]
配方 = ('工具/备走查料.sh', '原型/办公楼/测试/pw/package-lock.json')
流程 = ('.github/workflows/检查.yml', '.github/workflows/只跑几份.yml', '.github/workflows/存安装包.yml')


class 走查料(unittest.TestCase):
    def test_包的名字跟着配方换(self):
        该是 = 'walk-' + hashlib.sha256(b''.join((根 / 件).read_bytes() for 件 in 配方)).hexdigest()[:8]
        for 件 in 流程:
            self.assertEqual(re.findall(r'^ +key: (\S+)$', (根 / 件).read_text(encoding='utf-8'), re.M), [该是],
                             f'{件}：备料的法子变了，把 key 改成 {该是}（几个流程文件都改）')

    def test_存的和取的是同几个文件夹(self):
        夹 = [re.findall(r'^ +(~/\S+)$', (根 / 件).read_text(encoding='utf-8'), re.M) for 件 in 流程]
        self.assertEqual(夹, [夹[0]] * len(流程))
        self.assertIn('~/walk', 夹[0])

    def test_全跑和只跑几份_每台做的几步一样(self):
        步们 = [(根 / 件).read_text(encoding='utf-8').rsplit('    steps:\n', 1)[1] for 件 in 流程[:2]]
        self.assertEqual(步们[0], 步们[1], '检查.yml 和 只跑几份.yml 里每台做的那几步要改就两处一起改，不然单跑一份和全跑结果会不一样')

    def test_单叫规则的那台_把主线的历史也取下来(self):
        for 件 in 流程[:2]:                 # 只取一个提交的话，它没有 origin/main 可比，一叫就红
            取 = (根 / 件).read_text(encoding='utf-8').rsplit('- name: 取代码\n', 1)[1].split('- name:', 1)[0]
            self.assertIn("HOW: ${{ contains(matrix.parts, '规则') && '+refs/heads/main:refs/remotes/origin/main' || '--depth=1' }}", 取, 件)
            self.assertIn('origin "$GITHUB_SHA" "$HOW"', 取, 件)


if __name__ == '__main__':
    unittest.main()
