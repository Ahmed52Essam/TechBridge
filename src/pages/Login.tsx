import { useState, type FormEvent } from "react";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import { useNavigate, useSearchParams } from "react-router-dom";
import { apiUrl } from "../lib/api";
import { getSafeNextPath } from "../lib/store";

type LoginProps ={
    onLogin: () => Promise<boolean>;
};

export default function Login({ onLogin }: LoginProps) {
    const [status, setStatus] = useState('');
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const nextPath = getSafeNextPath(searchParams.get('next'));

    async function handleSubmit(event:FormEvent<HTMLFormElement>) {
        event.preventDefault();
        
        const form = new FormData(event.currentTarget);
        const data = {
            email: String(form.get('email') ?? ''),
            password: String(form.get('password') ?? ''),
        };

        try{
            const response = await fetch(apiUrl('/login'),{
                method  : 'POST',
                headers : { 'Content-Type' : 'application/json'},
                credentials : 'include',
                body    : JSON.stringify(data),
            });
            const result: {message?: string; detail?: string} = await response.json();
            if (response.ok) {
            const loaded = await onLogin();
            if (loaded) {
                setStatus(result.message ?? 'Logged in');
                navigate(nextPath);
            } else {
                setStatus('Login succeeded, but your browser blocked the session cookie. Please check cookie settings and try again.');
            }
            } else {
            setStatus(result.detail ?? 'Login failed');
            }

        } catch{
            setStatus('Could not reach the server');
        }        

    }
  return (
    <section className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-2xl font-semibold">Log in</h1>
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <Input id="email" name="email" type="email" label="Email" required autoComplete="email" />
        <Input
          id="password"
          name="password"
          type="password"
          label="Password"
          required
          autoComplete="current-password"
        />
        <Button type="submit">Log in</Button>
      </form>
      {status && <p role="status" className="mt-4">{status}</p>}
    </section>
  );
}