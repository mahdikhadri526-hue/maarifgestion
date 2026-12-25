import { render,screen,fireEvent,waitFor } from "@testing-library/react";
import { QueryClient,QueryClientProvider } from "@tanstack/react-query";
import { expect,it,vi } from "vitest";
const state=vi.hoisted(()=>({role:"admin",save:vi.fn(async()=>{}),rows:[{number:1,label:"Matin",active:true}]}));
vi.mock("@/contexts/AuthContext",()=>({useAuth:()=>({role:state.role,pdvId:"p"})}));
vi.mock("@/lib/cashCountOptions",()=>({useCashCountOptions:()=>({rows:state.rows,refresh:vi.fn(),isError:false}),saveCashCountOption:state.save}));
import { CashCountSettings } from "@/components/CashCountSettings";
const mount=(mode:"cash"|"till")=>render(<QueryClientProvider client={new QueryClient()}><CashCountSettings mode={mode}/></QueryClientProvider>);
it.each(["cash","till"] as const)("renomme un choix sans changer son numéro dans %s",async mode=>{
 mount(mode);fireEvent.click(screen.getByText("Gérer les comptages de ce PDV"));
 fireEvent.change(screen.getByLabelText("Nom du choix 1"),{target:{value:"Ouverture"}});
 fireEvent.click(screen.getByRole("button",{name:"Enregistrer le nom"}));
 await waitFor(()=>expect(state.save).toHaveBeenCalledWith("p",1,true,"Ouverture",mode));
});
it("refuse la gestion à un opérateur",()=>{state.role="operator";mount("till");expect(screen.queryByText("Gérer les comptages de ce PDV")).not.toBeInTheDocument();state.role="admin";});
