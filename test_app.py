import os
import json
import unittest
from io import BytesIO
from app import app, db, load_model_artifacts

class TestIDSApp(unittest.TestCase):
    def setUp(self):
        # Configure app for testing
        app.config['TESTING'] = True
        self.client = app.test_client()
        # Ensure model artifacts are loaded
        load_model_artifacts()

    def test_landing_page(self):
        """Test that the homepage loads successfully"""
        response = self.client.get('/')
        self.assertEqual(response.status_code, 200)
        self.assertIn(b'AI Cloud', response.data)

    def test_status_endpoint(self):
        """Test the /api/status endpoint"""
        response = self.client.get('/api/status')
        self.assertEqual(response.status_code, 200)
        data = json.loads(response.data.decode('utf-8'))
        self.assertIn('ready', data)
        self.assertTrue(data['ready'])

    def test_insights_endpoint(self):
        """Test the /api/insights endpoint"""
        response = self.client.get('/api/insights')
        self.assertEqual(response.status_code, 200)
        data = json.loads(response.data.decode('utf-8'))
        self.assertIn('accuracy', data)
        self.assertIn('precision', data)
        self.assertIn('recall', data)
        self.assertIn('roc_auc', data)
        self.assertIn('model_name', data)
        self.assertIn('model_params', data)

    def test_history_endpoint(self):
        """Test the /api/history endpoint"""
        response = self.client.get('/api/history')
        self.assertEqual(response.status_code, 200)
        data = json.loads(response.data.decode('utf-8'))
        self.assertIn('runs', data)
        self.assertIsInstance(data['runs'], list)

    def test_prediction_endpoint(self):
        """Test /api/predict with sample_test.csv file upload"""
        sample_path = os.path.join('data', 'sample_test.csv')
        self.assertTrue(os.path.exists(sample_path), "sample_test.csv should exist")

        with open(sample_path, 'rb') as f:
            file_content = f.read()

        data = {
            'file': (BytesIO(file_content), 'sample_test.csv')
        }
        response = self.client.post('/api/predict', data=data, content_type='multipart/form-data')
        self.assertEqual(response.status_code, 200)
        
        resp_data = json.loads(response.data.decode('utf-8'))
        self.assertIn('total', resp_data)
        self.assertIn('attacks', resp_data)
        self.assertIn('normal', resp_data)
        self.assertIn('attack_rate', resp_data)
        self.assertIn('predictions', resp_data)
        self.assertGreater(len(resp_data['predictions']), 0)
        
        # Check first prediction
        first_pred = resp_data['predictions'][0]
        self.assertIn('row', first_pred)
        self.assertIn('prediction', first_pred)
        self.assertIn('confidence', first_pred)
        self.assertIn('category', first_pred)
        self.assertIn('severity', first_pred)

    def test_invalid_file_upload(self):
        """Test /api/predict with unsupported file type"""
        data = {
            'file': (BytesIO(b'dummy content'), 'test.png')
        }
        response = self.client.post('/api/predict', data=data, content_type='multipart/form-data')
        self.assertEqual(response.status_code, 400)
        resp_data = json.loads(response.data.decode('utf-8'))
        self.assertIn('error', resp_data)

if __name__ == '__main__':
    unittest.main()
