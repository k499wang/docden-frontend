import React from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function TestButton() {
    const handleTestRequest = async () => {
        try {
            const { data: { session } } = await supabase.auth.getSession();
            
            if (!session?.access_token) {
                alert('No authentication token found');
                return;
            }

            console.log('Session:', session?.access_token);

            const response = await fetch('http://127.0.0.1:8000/api/v1/test', {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${session.access_token}`,
                    'Content-Type': 'application/json',
                },
            });

            const data = await response.json();
            console.log('Response:', data);
            alert(`Response: ${JSON.stringify(data)}`);
        } catch (error) {
            console.error('Error:', error);
            alert('Request failed');
        }
    };

    return (
        <button
            onClick={handleTestRequest}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
        >
            Test API Request
        </button>
    );
}