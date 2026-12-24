-- Skupine gredo odslej samo prek profila (003); stari funkciji brez profila nista več potrebni.
drop function public.create_group(text, text);
drop function public.join_group(text, text);
