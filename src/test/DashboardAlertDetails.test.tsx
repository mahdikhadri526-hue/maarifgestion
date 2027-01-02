import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DashboardAlertDetails } from "@/components/DashboardAlertDetails";

describe("Alertes de la première table", () => {
  it("garde le titre et le signal, et ouvre les détails dans une fenêtre", () => {
    render(<>
      <DashboardAlertDetails title="Commandes à remettre"><p>Détail commandes</p></DashboardAlertDetails>
      <DashboardAlertDetails title="Nouvelle passation du PDV"><p>Détail passations</p></DashboardAlertDetails>
    </>);
    const alerts = screen.getAllByRole("alert");
    const orders = alerts.find((alert) => within(alert).queryByRole("button", { name: "Commandes à remettre" }))!;
    const handovers = alerts.find((alert) => within(alert).queryByRole("button", { name: "Nouvelle passation du PDV" }))!;
    expect(within(orders).getByTestId("alert-photo-count")).toHaveTextContent("!");
    expect(screen.queryByText("Détail commandes")).not.toBeInTheDocument();
    expect(screen.queryByText("Détail passations")).not.toBeInTheDocument();
    fireEvent.click(within(orders).getByRole("button", { name: "Commandes à remettre" }));
    expect(within(screen.getByRole("dialog", { name: "Commandes à remettre" })).getByText("Détail commandes")).toBeVisible();
    expect(screen.queryByText("Détail passations")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Fermer$/ }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(within(handovers).getByRole("button", { name: "Nouvelle passation du PDV" }));
    expect(within(screen.getByRole("dialog", { name: "Nouvelle passation du PDV" })).getByText("Détail passations")).toBeVisible();
    expect(screen.queryByText("Détail commandes")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Fermer$/ }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});