from unittest import TestCase
from unittest.mock import patch

from backend.utils.gen_username import gen_username


class GenUsernameTests(TestCase):
    def test_chooses_first_available_username(self):
        cases = [
            ([], 'asmith'),
            (['asmith2'], 'asmith'),
            (['asmith', 'asmith2'], 'asmith1'),
            (['asmith', 'asmith1', 'asmith2'], 'asmith3'),
            (['asmith', 'asmith1', 'asmith3'], 'asmith2'),
            (['asmith', 'asmithson', 'asmith10'], 'asmith1'),
        ]
        for existing, expected in cases:
            with self.subTest(existing=existing):
                with patch('backend.utils.gen_username.get_user_model') as model:
                    model.return_value.objects.filter.return_value.values_list.return_value = existing
                    self.assertEqual(gen_username('Alice', 'Smith'), expected)
                    model.return_value.objects.filter.assert_called_once_with(
                        person_username__startswith='asmith',
                    )

    def test_preserves_normalization_and_seven_character_surname(self):
        with patch('backend.utils.gen_username.get_user_model') as model:
            model.return_value.objects.filter.return_value.values_list.return_value = []
            self.assertEqual(gen_username('Željko', 'Čačić-Long'), 'zcaciclo')

    def test_full_length_base_with_existing_suffix_and_gap(self):
        with patch('backend.utils.gen_username.get_user_model') as model:
            model.return_value.objects.filter.return_value.values_list.return_value = [
                'alongnam', 'alongnam2', 'alongname',
            ]
            self.assertEqual(gen_username('Alice', 'Longname'), 'alongnam1')
