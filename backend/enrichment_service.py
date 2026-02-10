"""
Enrichment Service - Apollo.io, Clearbit, and AI fallback
"""
import httpx
from datetime import datetime

APOLLO_API_URL = 'https://api.apollo.io/v1'
CLEARBIT_API_URL = 'https://person.clearbit.com/v2'


class EnrichmentService:
    def __init__(self, db, ai_service=None):
        self.db = db
        self.ai_service = ai_service
    
    async def _get_settings(self):
        settings = await self.db.integration_settings.find_one({'_id': 'global'})
        return settings or {}
    
    async def enrich_lead(self, name: str, email: str = '', phone: str = '',
                          linkedin: str = '', location: str = '', lead_id: str = None):
        """
        Enrich a lead using available providers.
        Priority: Apollo -> Clearbit -> AI Fallback
        """
        settings = await self._get_settings()
        results = []
        
        # Try Apollo.io
        apollo_key = settings.get('apollo', {}).get('api_key', '')
        if apollo_key:
            apollo_result, error = await self._apollo_enrich(apollo_key, email, name)
            if apollo_result:
                results.append({
                    'source': 'apollo',
                    'data': apollo_result,
                    'quality': 'verified'
                })
        
        # Try Clearbit
        clearbit_key = settings.get('clearbit', {}).get('api_key', '')
        if clearbit_key and email:
            clearbit_result, error = await self._clearbit_enrich(clearbit_key, email)
            if clearbit_result:
                results.append({
                    'source': 'clearbit',
                    'data': clearbit_result,
                    'quality': 'verified'
                })
        
        # AI Fallback if no paid provider results
        if not results and self.ai_service:
            ai_result = await self.ai_service.enrich_lead_data(
                name=name, email=email, phone=phone,
                linkedin=linkedin, location=location
            )
            results.append({
                'source': 'ai_analysis',
                'data': ai_result,
                'quality': 'ai_estimated'
            })
        
        # Merge and store enrichment
        merged = self._merge_enrichment(results)
        merged['enriched_at'] = datetime.utcnow().isoformat()
        merged['sources'] = [r['source'] for r in results]
        
        # Store in lead if lead_id provided
        if lead_id:
            from bson import ObjectId
            await self.db.leads.update_one(
                {'_id': ObjectId(lead_id)},
                {'$set': {
                    'enrichment_data': merged,
                    'updated_at': datetime.utcnow()
                }}
            )
            
            # Store enrichment snapshot
            await self.db.enrichment_snapshots.insert_one({
                'lead_id': lead_id,
                'results': results,
                'merged': merged,
                'created_at': datetime.utcnow()
            })
        
        return merged
    
    async def _apollo_enrich(self, api_key: str, email: str, name: str = ''):
        """Enrich via Apollo.io People Enrichment API"""
        try:
            async with httpx.AsyncClient() as client:
                # People enrichment
                response = await client.post(
                    f'{APOLLO_API_URL}/people/match',
                    headers={'Content-Type': 'application/json'},
                    json={
                        'api_key': api_key,
                        'email': email,
                        'first_name': name.split()[0] if name else '',
                        'last_name': name.split()[-1] if name and len(name.split()) > 1 else ''
                    },
                    timeout=15
                )
                
                if response.status_code == 200:
                    data = response.json()
                    person = data.get('person', {})
                    if person:
                        return {
                            'full_name': person.get('name', ''),
                            'title': person.get('title', ''),
                            'company': person.get('organization', {}).get('name', ''),
                            'company_size': person.get('organization', {}).get('estimated_num_employees', ''),
                            'industry': person.get('organization', {}).get('industry', ''),
                            'linkedin_url': person.get('linkedin_url', ''),
                            'twitter_url': person.get('twitter_url', ''),
                            'city': person.get('city', ''),
                            'state': person.get('state', ''),
                            'country': person.get('country', ''),
                            'headline': person.get('headline', ''),
                            'departments': person.get('departments', []),
                            'seniority': person.get('seniority', ''),
                        }, None
                    return None, 'No person found'
                else:
                    return None, f'Apollo API error: {response.status_code}'
        except Exception as e:
            return None, f'Apollo enrichment failed: {str(e)}'
    
    async def _clearbit_enrich(self, api_key: str, email: str):
        """Enrich via Clearbit Enrichment API"""
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f'{CLEARBIT_API_URL}/combined/find',
                    params={'email': email},
                    headers={'Authorization': f'Bearer {api_key}'},
                    timeout=15
                )
                
                if response.status_code == 200:
                    data = response.json()
                    person = data.get('person', {})
                    company = data.get('company', {})
                    return {
                        'full_name': person.get('fullName', ''),
                        'title': person.get('employment', {}).get('title', ''),
                        'company': company.get('name', ''),
                        'company_size': company.get('metrics', {}).get('employees', ''),
                        'industry': company.get('category', {}).get('industry', ''),
                        'linkedin_url': person.get('linkedin', {}).get('handle', ''),
                        'twitter_url': person.get('twitter', {}).get('handle', ''),
                        'city': person.get('geo', {}).get('city', ''),
                        'state': person.get('geo', {}).get('state', ''),
                        'country': person.get('geo', {}).get('country', ''),
                        'bio': person.get('bio', ''),
                        'company_domain': company.get('domain', ''),
                        'company_description': company.get('description', ''),
                    }, None
                elif response.status_code == 202:
                    return None, 'Clearbit is still processing. Try again in a few seconds.'
                else:
                    return None, f'Clearbit API error: {response.status_code}'
        except Exception as e:
            return None, f'Clearbit enrichment failed: {str(e)}'
    
    def _merge_enrichment(self, results):
        """Merge enrichment data from multiple sources"""
        merged = {
            'enriched_profile': {},
            'data_quality': 'ai_estimated',
            'confidence': 0.5,
            'sources': []
        }
        
        for result in results:
            source = result['source']
            data = result['data']
            quality = result['quality']
            
            if quality == 'verified':
                merged['data_quality'] = 'verified'
                merged['confidence'] = max(merged['confidence'], 0.9)
            
            if source in ('apollo', 'clearbit'):
                # Merge verified data (overwrites AI estimates)
                for key, value in data.items():
                    if value and (not merged['enriched_profile'].get(key) or quality == 'verified'):
                        merged['enriched_profile'][key] = value
            elif source == 'ai_analysis':
                # Use AI data as fallback
                if isinstance(data, dict):
                    if 'enriched_profile' in data:
                        for key, value in data['enriched_profile'].items():
                            if value and not merged['enriched_profile'].get(key):
                                merged['enriched_profile'][key] = value
                    merged['confidence'] = data.get('confidence', 0.5)
        
        return merged
