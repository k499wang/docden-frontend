import React, { useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function TestButton() {
    const [selectedFile, setSelectedFile] = useState<File | null>(null);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            setSelectedFile(file);
        }
    };

    const handleFileUpload = async () => {
        if (!selectedFile) {
            alert('Please select a file first');
            return;
        }

        try {
            const { data: { session } } = await supabase.auth.getSession();
            
            if (!session?.access_token) {
                alert('No authentication token found');
                return;
            }

            const formData = new FormData();
            formData.append('file', selectedFile);

            const response = await fetch('http://127.0.0.1:8000/api/v1/upload/f694f33b-d381-42b4-bd00-15e5706841f8/upload/6c28f5f8-3e61-41c0-876c-c645d47bfdac', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${session.access_token}`,
                },
                body: formData,
            });

            const data = await response.json();
            console.log('Response:', data);
            alert(`Upload successful: ${JSON.stringify(data)}`);
        } catch (error) {
            console.error('Error:', error);
            alert('Upload failed');
        }
    };

    return (
        <div className="space-y-4">
            <input
                type="file"
                onChange={handleFileChange}
                className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
            />
            <button
                onClick={handleFileUpload}
                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-300"
                disabled={!selectedFile}
            >
                Upload File
            </button>
        </div>
    );
}