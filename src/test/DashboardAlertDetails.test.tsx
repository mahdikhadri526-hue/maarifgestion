import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DashboardAlertDetails } from "@/components/DashboardAlertDetails";

describe("Alertes de la première table", () => {
  it("garde le titre et le signal, et ouvre chaque détail indépendamment", () => {
    render(<>
      <DashboardAlertDetails title="Commandes à remettre"><p>Détail commandes</p></DashboardAlertDetails>
      <DashboardAlertDetails title="Nouvelle passation du PDV"><p>Détail passations</p></DashboardAlertDetails>
    </>);
    const alerts = screen.getAllByRole("alert");
    const orders = alerts.find((alert) => within(alert).queryByRole("button", { name: "Commandes à remettre" }))!;
    const handovers = alerts.find((alert) => within(alert).queryByRole("button", { name: "Nouvelle passation du PDV" }))!;
    expect(within(orders).getByLabelText("Alerte")).toBeVisible();
    expect(screen.queryByText("Détail commandes")).not.toBeInTheDocument();
    expect(screen.queryByText("Détail passations")).not.toBeInTheDocument();
    fireEvent.click(within(orders).getByRole("button", { name: "Commandes à remettre" }));
    expect(screen.getByText("Détail commandes")).toBeVisible();
    expect(screen.queryByText("Détail passations")).not.toBeInTheDocument();
    fireEvent.click(within(handovers).getByRole("button", { name: "Nouvelle passation du PDV" }));
    expect(screen.getByText("Détail passations")).toBeVisible();
    fireEvent.click(within(orders).getByRole("button", { name: "Commandes à remettre" }));
    expect(screen.queryByText("Détail commandes")).not.toBeInTheDocument();
    expect(screen.getByText("Détail passations")).toBeVisible();
  });
});