import TableData from "../../components/tables";
import { useBreadcrumb } from "../../context/breadcrumbContext";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import type { responseType } from "../../interfaces/interfaces";
import { useQuery } from "@tanstack/react-query";
import { useWebSocketData } from "../../types/useWebsocketData";
import { wsURL } from "../../types/sharedCode";

const Report = () => {
  const [searchQuery, setSearchQuery] = useState("");

  const navigate = useNavigate();
  const { setBreadcrumbs } = useBreadcrumb();

  useEffect(() => {
    setBreadcrumbs([{ label: "Report", path: "/super-admin/super-report" }]);
  }, [setBreadcrumbs]);

  const { data: client } = useWebSocketData<responseType>({
    fetchUrl: "/api/get-clients",
    wsUrl: wsURL,
    messageTypes: ["CLIENTS_UPDATED", "INITIAL_DATA"],
  });

  const { data: position } = useWebSocketData<responseType>({
    fetchUrl: "/api/get-positions",
    wsUrl: wsURL,
    messageTypes: ["POSITIONS_UPDATED", "INITIAL_DATA"],
  });

  const { data: scores } = useWebSocketData<responseType>({
    fetchUrl: "/api/get-user-scores",
    wsUrl: wsURL,
    messageTypes: ["SCORE_UPDATED", "INITIAL_DATA"],
  });

  const getClientName = (object: any, clientId: number) => {
    const selectedClient = object?.find((client: any) => client.id == clientId);
    return selectedClient ? selectedClient.clientName : null;
  };

  const getPositionName = (object: any, positionId: number) => {
    const selectedPosition = object?.find(
      (position: any) => position.id == positionId,
    );
    return selectedPosition ? selectedPosition.positionName : null;
  };

  const modul1Score = (jumlahBenar: number) => {
    const score = (jumlahBenar / 50) * 100;
    return score;
  };

  const secondsToTime = (e: number) => {
    const m = Math.floor((e % 3600) / 60)
        .toString()
        .padStart(2, "0"),
      s = Math.floor(e % 60)
        .toString()
        .padStart(2, "0");

    return m + ":" + s;
    //return `${h}:${m}:${s}`;
  };

  const UserDataTest: any = scores?.data?.map((scores: any) => ({
    id: scores.id,
    userId: scores.userId,
    name: scores.name,
    position: getPositionName(position?.data, scores.positionId),
    client: getClientName(client?.data, scores.clientId),
    tgl_psikotes: new Date(scores.testDate).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "numeric",
      year: "numeric",
    }),
    lokasi: "",
    modul1Status: modul1Score(scores.jumlahBenar),
    modul2Status: scores.resultId === null ? "No Score" : "Finished",
    duration: secondsToTime(scores.timeToFinish),
    IQ: scores.IQscore,
    apsek_G: scores.G,
    apsek_L: scores.L,
    apsek_I: scores.I,
    apsek_T: scores.T,
    apsek_V: scores.V,
    apsek_S: scores.S,
    apsek_R: scores.R,
    apsek_D: scores.D,
    apsek_C: scores.C,
    apsek_E: scores.E,
    apsek_N: scores.N,
    apsek_A: scores.A,
    apsek_P: scores.P,
    apsek_X: scores.X,
    apsek_B: scores.B,
    apsek_O: scores.O,
    apsek_Z: scores.Z,
    apsek_K: scores.K,
    apsek_F: scores.F,
    apsek_W: scores.W,
    keterangan: scores.keterangan,
  }));

  const filteredUserData = UserDataTest?.filter((scores: any) => {
    if (!searchQuery) {
      return true;
    }

    const query = searchQuery.toLowerCase();

    return (
      scores.name.includes(query) ||
      scores.position?.toLowerCase().includes(query) ||
      scores.client?.toLowerCase().includes(query) ||
      scores.tgl_psikotes?.includes(query) ||
      scores.keterangan?.toLowerCase().includes(query)
    );
  });

  const handleExport = () => {
    console.log(UserDataTest);
    var wb = XLSX.utils.book_new(),
      ws = XLSX.utils.json_to_sheet(UserDataTest);

    XLSX.utils.book_append_sheet(wb, ws, "MySheet1");
    XLSX.writeFile(wb, "user-export.xlsx");
  };

  if (!scores) {
    return <div>No test scores submitted yet</div>;
  }

  return (
    <div>
      <TableData
        title="Report Data"
        searchable
        onSearch={(query) => setSearchQuery(query)}
        onExport={handleExport}
        onImport={""}
        data={filteredUserData}
        columns={[
          { header: "Id", accessor: "id" },
          { header: "Nama", accessor: "name" },
          { header: "posisi", accessor: "position" },
          { header: "Klien", accessor: "client" },
          { header: "Tgl Psikotes", accessor: "tgl_psikotes" },
          {
            header: "Score Psikotes 1",
            accessor: "modul1Status",
            render: (row) => <span>{row.modul1Status} / 100</span>,
          },
          {
            header: "Psikotes 2 Status",
            accessor: "modul2Status",
            render: (row) => (
              <span
                className={`badge ${
                  row.modul2Status === "Finished"
                    ? "badge-success"
                    : "badge-neutral"
                }`}
              >
                {row.modul2Status}
              </span>
            ),
          },
          {
            header: "Durasi Psikotes",
            accessor: "duration",
          },
          {
            header: "Keterangan",
            accessor: "keterangan",
          },
          {
            header: "Aksi",
            render: (row: any) => (
              <button
                className="btn btn-sm btn-outline btn-info"
                onClick={() => navigate(`/psikogram/${row.userId}`)}
              >
                Lihat Hasil
              </button>
            ),
          },
        ]}
      />
    </div>
  );
};

export default Report;
