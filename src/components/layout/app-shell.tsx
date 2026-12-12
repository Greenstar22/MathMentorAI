'use client';

import {
  Home,
  ScanLine,
  User,
  TrendingUp,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarInset,
  SidebarFooter,
} from '@/components/ui/sidebar';
import { Logo } from '@/components/icons';
import { Separator } from '@/components/ui/separator';
import { useFirebase } from '@/hooks/use-firebase-context';

const menuItems = [
  {
    href: '/',
    label: 'Home',
    icon: Home,
  },
  {
    href: '/analyze',
    label: 'Analyze',
    icon: ScanLine,
  },
  {
    href: '/progress',
    label: 'Progress',
    icon: TrendingUp,
  },
  {
    href: '/account',
    label: 'Account',
    icon: User,
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user } = useFirebase();
  const isAnonymous = user?.isAnonymous ?? true;


  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
          <div className="flex items-center gap-2">
            <Logo className="size-6 text-primary" />
            <span className="text-base font-semibold">MathMentor AI</span>
          </div>
        </SidebarHeader>
        <SidebarMenu>
          {menuItems.map((item) => {
            const isDisabled = item.href === '/progress' && isAnonymous;
            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  asChild
                  isActive={pathname === item.href}
                  tooltip={item.label}
                  disabled={isDisabled}
                  aria-disabled={isDisabled}
                >
                  <Link href={isDisabled ? '#' : item.href} tabIndex={isDisabled ? -1 : undefined}>
                    <item.icon />
                    <span>{item.label}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
           })}
        </SidebarMenu>
        <SidebarFooter className="mt-auto">
          <Separator className="my-2" />
          <p className="text-xs text-muted-foreground p-2">
            © {new Date().getFullYear()} MathMentor AI
          </p>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>{children}</SidebarInset>
    </SidebarProvider>
  );
}
