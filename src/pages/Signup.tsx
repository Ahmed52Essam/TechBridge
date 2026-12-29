import { useState, type FormEvent } from 'react';
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import { useNavigate, useSearchParams } from "react-router-dom";
import { apiUrl } from "../lib/api";
import { getSafeNextPath } from "../lib/store";

export default function Signup(){
    const [status, setStatus] = useState('');
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const nextPath = searchParams.get('next');
    const loginPath = nextPath ? `/login?next=${encodeURIComponent(getSafeNextPath(nextPath))}` : '/login';
    
    async function handleSubmit(event:FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const form = new FormData(event.currentTarget);
        const data = {
            name: String(form.get('name') ?? ''),
            email: String(form.get('email') ?? ''),
            password: String(form.get('password') ?? ''),
        };

        try{
            const response = await fetch(apiUrl('/signup'),{
                method  : 'POST',
                headers : { 'Content-Type' : 'application/json'},
                credentials : 'include',
                body    : JSON.stringify(data),
            });
            const result: {message?: string; detail?: string} = await response.json();
            if(response.ok){
                setStatus(result.message ?? 'Account created');
                navigate(loginPath);
            }else{
                setStatus(result.detail ?? 'Signup failed');
            }

        } catch{
            setStatus('Could not reach the server');
        }
    }

    return(
        <section className="mx-auto max-w-md px-4 py-12">
        <h1 className="text-2xl font-semibold">Create an account</h1>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <Input id="name" name="name" label="Name" required autoComplete="name" />
        <Input id="email" name="email" type="email" label="Email" required autoComplete="email" />
        <Input
            id="password"
            name="password"
            type="password"
            label="Password"
            required
            autoComplete="new-password"
        />
        <Button type="submit">Create account</Button>
        </form>
        {status && <p role="status" className="mt-4">{status}</p>}        
        </section>
    );
}